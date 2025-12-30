use anyhow::Result;
use chrono::Utc;
use dashmap::DashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::mpsc;
use tokio::time::interval;
use tracing::{debug, error, info, warn};

use crate::models::{parse_options_ticker, ContractType, OptionsContract};
use crate::storage::MongoStorage;
use crate::websocket::{
    OptionsAggregateMessage, OptionsQuoteMessage, OptionsTradeMessage, PolygonMessage,
};

const BATCH_SIZE: usize = 1000;
const FLUSH_INTERVAL: Duration = Duration::from_secs(5);

/// High-throughput processing pipeline for options data
pub struct ProcessingPipeline {
    storage: Arc<MongoStorage>,
    contracts: Arc<DashMap<String, OptionsContract>>,
    stats: Arc<PipelineStats>,
    batch_size: usize,
}

#[derive(Default)]
pub struct PipelineStats {
    pub messages_received: AtomicU64,
    pub contracts_processed: AtomicU64,
    pub contracts_saved: AtomicU64,
    pub errors: AtomicU64,
}

impl PipelineStats {
    pub fn log_stats(&self, elapsed: Duration) {
        let msgs = self.messages_received.load(Ordering::Relaxed);
        let processed = self.contracts_processed.load(Ordering::Relaxed);
        let saved = self.contracts_saved.load(Ordering::Relaxed);
        let errors = self.errors.load(Ordering::Relaxed);
        let rate = msgs as f64 / elapsed.as_secs_f64();

        info!(
            "Pipeline stats: {} msgs ({:.0}/sec), {} processed, {} saved, {} errors",
            msgs, rate, processed, saved, errors
        );
    }

    pub fn reset(&self) {
        self.messages_received.store(0, Ordering::Relaxed);
        self.contracts_processed.store(0, Ordering::Relaxed);
        self.contracts_saved.store(0, Ordering::Relaxed);
        self.errors.store(0, Ordering::Relaxed);
    }
}

impl ProcessingPipeline {
    pub fn new(storage: Arc<MongoStorage>, batch_size: usize) -> Self {
        Self {
            storage,
            contracts: Arc::new(DashMap::new()),
            stats: Arc::new(PipelineStats::default()),
            batch_size,
        }
    }

    /// Start the processing pipeline
    pub async fn run(
        self: Arc<Self>,
        mut message_rx: mpsc::Receiver<PolygonMessage>,
        max_concurrent_tasks: usize,
    ) -> Result<()> {
        info!(
            "Starting processing pipeline (batch_size={}, max_tasks={})",
            self.batch_size, max_concurrent_tasks
        );

        let (process_tx, mut process_rx) = mpsc::channel::<PolygonMessage>(100_000);

        // Spawn worker tasks for message processing
        let pipeline_clone = Arc::clone(&self);
        let worker_handle = tokio::spawn(async move {
            let semaphore = Arc::new(tokio::sync::Semaphore::new(max_concurrent_tasks));
            let mut handles = Vec::new();

            while let Some(msg) = process_rx.recv().await {
                let permit = semaphore.clone().acquire_owned().await.unwrap();
                let pipeline = Arc::clone(&pipeline_clone);

                let handle = tokio::spawn(async move {
                    pipeline.process_message(msg).await;
                    drop(permit);
                });
                handles.push(handle);

                // Clean up completed handles periodically
                if handles.len() > max_concurrent_tasks * 2 {
                    handles.retain(|h| !h.is_finished());
                }
            }

            // Wait for remaining tasks
            for handle in handles {
                let _ = handle.await;
            }
        });

        // Spawn flush task
        let flush_pipeline = Arc::clone(&self);
        let flush_handle = tokio::spawn(async move {
            let mut flush_interval = interval(FLUSH_INTERVAL);
            let mut stats_interval = interval(Duration::from_secs(10));
            let start = Instant::now();

            loop {
                tokio::select! {
                    _ = flush_interval.tick() => {
                        if let Err(e) = flush_pipeline.flush_to_storage().await {
                            error!("Flush error: {:?}", e);
                        }
                    }
                    _ = stats_interval.tick() => {
                        flush_pipeline.stats.log_stats(start.elapsed());
                    }
                }
            }
        });

        // Forward messages from websocket to processor
        while let Some(msg) = message_rx.recv().await {
            self.stats.messages_received.fetch_add(1, Ordering::Relaxed);

            if process_tx.send(msg).await.is_err() {
                warn!("Process channel closed");
                break;
            }
        }

        drop(process_tx);
        let _ = worker_handle.await;
        flush_handle.abort();

        // Final flush
        self.flush_to_storage().await?;

        Ok(())
    }

    async fn process_message(&self, msg: PolygonMessage) {
        match msg {
            PolygonMessage::OptionsAggregate(agg) => {
                self.process_aggregate(&agg).await;
            }
            PolygonMessage::OptionsTrade(trade) => {
                self.process_trade(&trade).await;
            }
            PolygonMessage::OptionsQuote(quote) => {
                self.process_quote(&quote).await;
            }
            PolygonMessage::Status(_) => {}
        }
    }

    async fn process_aggregate(&self, msg: &OptionsAggregateMessage) {
        let ticker = &msg.sym;

        self.contracts
            .entry(ticker.clone())
            .and_modify(|contract| {
                if let Some(price) = msg.c {
                    contract.last_price = Some(price);
                }
                if let Some(vol) = msg.v {
                    contract.volume = Some(vol as i32);
                }
                contract.last_updated = Utc::now();
                contract.calculate_derived_metrics();
            })
            .or_insert_with(|| self.create_contract(ticker, msg.c, msg.v.map(|v| v as i32)));

        self.stats
            .contracts_processed
            .fetch_add(1, Ordering::Relaxed);
    }

    async fn process_trade(&self, msg: &OptionsTradeMessage) {
        let ticker = &msg.sym;

        self.contracts
            .entry(ticker.clone())
            .and_modify(|contract| {
                if let Some(price) = msg.p {
                    contract.last_price = Some(price);
                }
                // Accumulate volume
                if let Some(size) = msg.s {
                    contract.volume = Some(contract.volume.unwrap_or(0) + size);
                }
                contract.last_updated = Utc::now();
            })
            .or_insert_with(|| self.create_contract(ticker, msg.p, msg.s));

        self.stats
            .contracts_processed
            .fetch_add(1, Ordering::Relaxed);
    }

    async fn process_quote(&self, msg: &OptionsQuoteMessage) {
        let ticker = &msg.sym;

        self.contracts
            .entry(ticker.clone())
            .and_modify(|contract| {
                if let Some(bid) = msg.bp {
                    contract.bid = Some(bid);
                }
                if let Some(ask) = msg.ap {
                    contract.ask = Some(ask);
                }
                if let Some(bs) = msg.bs {
                    contract.bid_size = Some(bs);
                }
                if let Some(ask_size) = msg.ask_size {
                    contract.ask_size = Some(ask_size);
                }
                contract.last_updated = Utc::now();
                contract.calculate_derived_metrics();
            })
            .or_insert_with(|| {
                let mut contract = self.create_contract(ticker, None, None);
                contract.bid = msg.bp;
                contract.ask = msg.ap;
                contract.bid_size = msg.bs;
                contract.ask_size = msg.ask_size;
                contract.calculate_derived_metrics();
                contract
            });

        self.stats
            .contracts_processed
            .fetch_add(1, Ordering::Relaxed);
    }

    fn create_contract(
        &self,
        ticker: &str,
        last_price: Option<f64>,
        volume: Option<i32>,
    ) -> OptionsContract {
        let (underlying, expiration, contract_type, strike) =
            parse_options_ticker(ticker).unwrap_or_else(|| {
                (
                    "UNKNOWN".to_string(),
                    Utc::now(),
                    ContractType::Call,
                    0.0,
                )
            });

        let mut contract = OptionsContract::new(
            ticker.to_string(),
            underlying,
            contract_type,
            strike,
            expiration,
        );
        contract.last_price = last_price;
        contract.volume = volume;
        contract
    }

    async fn flush_to_storage(&self) -> Result<()> {
        let contracts_to_save: Vec<OptionsContract> = self
            .contracts
            .iter()
            .map(|entry| entry.value().clone())
            .collect();

        if contracts_to_save.is_empty() {
            return Ok(());
        }

        let count = contracts_to_save.len();
        debug!("Flushing {} contracts to storage", count);

        // Process in batches
        for chunk in contracts_to_save.chunks(self.batch_size) {
            match self.storage.upsert_contracts(chunk.to_vec()).await {
                Ok(saved) => {
                    self.stats
                        .contracts_saved
                        .fetch_add(saved as u64, Ordering::Relaxed);
                }
                Err(e) => {
                    error!("Failed to save batch: {:?}", e);
                    self.stats.errors.fetch_add(1, Ordering::Relaxed);
                }
            }
        }

        // Clear processed contracts
        self.contracts.clear();

        info!("Flushed {} contracts to storage", count);
        Ok(())
    }
}
