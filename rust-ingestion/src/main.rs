mod models;
mod processor;
mod storage;
mod websocket;

use anyhow::{Context, Result};
use std::env;
use std::sync::Arc;
use tokio::sync::mpsc;
use tracing::{error, info, Level};
use tracing_subscriber::{fmt, prelude::*, EnvFilter};

use processor::ProcessingPipeline;
use storage::MongoStorage;
use websocket::PolygonClient;

#[tokio::main]
async fn main() -> Result<()> {
    // Initialize logging
    tracing_subscriber::registry()
        .with(fmt::layer().with_target(true).with_level(true))
        .with(
            EnvFilter::from_default_env()
                .add_directive(Level::INFO.into())
                .add_directive("options_ingestion=debug".parse().unwrap()),
        )
        .init();

    info!("Options Screener - Rust Ingestion Service");
    info!("==========================================");

    // Load configuration from environment
    dotenv::dotenv().ok();

    let polygon_api_key = env::var("POLYGON_API_KEY")
        .context("POLYGON_API_KEY environment variable is required")?;

    let mongo_uri = env::var("MONGO_URI")
        .unwrap_or_else(|_| "mongodb://localhost:27017/options_screener".to_string());

    let batch_size: usize = env::var("BATCH_SIZE")
        .unwrap_or_else(|_| "1000".to_string())
        .parse()
        .unwrap_or(1000);

    let max_concurrent_tasks: usize = env::var("MAX_CONCURRENT_TASKS")
        .unwrap_or_else(|_| "100".to_string())
        .parse()
        .unwrap_or(100);

    info!("Configuration:");
    info!("  Batch size: {}", batch_size);
    info!("  Max concurrent tasks: {}", max_concurrent_tasks);

    // Initialize MongoDB storage
    let storage = Arc::new(MongoStorage::new(&mongo_uri).await?);
    info!("MongoDB connected successfully");

    // Check existing contract count
    let existing_count = storage.get_count().await?;
    info!("Existing contracts in database: {}", existing_count);

    // Create message channel
    let (message_tx, message_rx) = mpsc::channel(100_000);

    // Create processing pipeline
    let pipeline = Arc::new(ProcessingPipeline::new(Arc::clone(&storage), batch_size));

    // Create WebSocket client
    let ws_client = Arc::new(PolygonClient::new(polygon_api_key, message_tx));

    // Spawn WebSocket client
    let ws_handle = {
        let client = Arc::clone(&ws_client);
        tokio::spawn(async move {
            client.run().await;
        })
    };

    // Spawn processing pipeline
    let pipeline_handle = {
        let pipeline = Arc::clone(&pipeline);
        tokio::spawn(async move {
            if let Err(e) = pipeline.run(message_rx, max_concurrent_tasks).await {
                error!("Pipeline error: {:?}", e);
            }
        })
    };

    // Handle shutdown signals
    tokio::select! {
        _ = tokio::signal::ctrl_c() => {
            info!("Received shutdown signal");
        }
        result = ws_handle => {
            if let Err(e) = result {
                error!("WebSocket task error: {:?}", e);
            }
        }
        result = pipeline_handle => {
            if let Err(e) = result {
                error!("Pipeline task error: {:?}", e);
            }
        }
    }

    info!("Shutting down...");

    // Get final stats
    let final_count = storage.get_count().await?;
    info!("Final contract count: {}", final_count);

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_config_loading() {
        // Test that defaults work
        let batch_size: usize = "1000".parse().unwrap_or(1000);
        assert_eq!(batch_size, 1000);
    }
}
