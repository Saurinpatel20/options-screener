use anyhow::{Context, Result};
use bson::{doc, to_document, Document};
use mongodb::{
    options::{ClientOptions, FindOptions, UpdateOptions},
    Client, Collection, Database,
};
use std::time::Duration;
use tracing::{debug, info};

use crate::models::OptionsContract;

const DB_NAME: &str = "options_screener";
const CONTRACTS_COLLECTION: &str = "options_contracts";

pub struct MongoStorage {
    db: Database,
    contracts: Collection<OptionsContract>,
}

impl MongoStorage {
    pub async fn new(connection_uri: &str) -> Result<Self> {
        info!("Connecting to MongoDB...");

        let mut client_options = ClientOptions::parse(connection_uri)
            .await
            .context("Failed to parse MongoDB connection string")?;

        // Configure connection pool
        client_options.min_pool_size = Some(5);
        client_options.max_pool_size = Some(100);
        client_options.connect_timeout = Some(Duration::from_secs(10));
        client_options.server_selection_timeout = Some(Duration::from_secs(10));

        let client = Client::with_options(client_options)
            .context("Failed to create MongoDB client")?;

        // Verify connection
        client
            .database("admin")
            .run_command(doc! { "ping": 1 })
            .await
            .context("Failed to ping MongoDB")?;

        let db = client.database(DB_NAME);
        let contracts = db.collection::<OptionsContract>(CONTRACTS_COLLECTION);

        info!("Connected to MongoDB successfully");

        Ok(Self { db, contracts })
    }

    /// Upsert a batch of contracts
    pub async fn upsert_contracts(&self, contracts: Vec<OptionsContract>) -> Result<usize> {
        if contracts.is_empty() {
            return Ok(0);
        }

        let options = UpdateOptions::builder().upsert(true).build();
        let mut success_count = 0;

        // Use bulk write for better performance
        let bulk_writes: Vec<mongodb::options::WriteModel<OptionsContract>> = contracts
            .iter()
            .filter_map(|contract| {
                let filter = doc! { "ticker": &contract.ticker };
                let update_doc = to_document(contract).ok()?;
                Some(mongodb::options::WriteModel::UpdateOne {
                    filter,
                    update: doc! { "$set": update_doc },
                    array_filters: None,
                    collation: None,
                    hint: None,
                    upsert: Some(true),
                })
            })
            .collect();

        if !bulk_writes.is_empty() {
            match self.contracts.bulk_write(bulk_writes).await {
                Ok(result) => {
                    success_count = result.modified_count as usize + result.upserted_count as usize;
                    debug!(
                        "Bulk write: {} modified, {} upserted",
                        result.modified_count, result.upserted_count
                    );
                }
                Err(e) => {
                    // Fallback to individual upserts
                    debug!("Bulk write failed, falling back to individual upserts: {:?}", e);
                    for contract in &contracts {
                        if self.upsert_single(contract).await.is_ok() {
                            success_count += 1;
                        }
                    }
                }
            }
        }

        Ok(success_count)
    }

    async fn upsert_single(&self, contract: &OptionsContract) -> Result<()> {
        let filter = doc! { "ticker": &contract.ticker };
        let update = doc! { "$set": to_document(contract)? };
        let options = UpdateOptions::builder().upsert(true).build();

        self.contracts
            .update_one(filter, update)
            .with_options(options)
            .await
            .context("Failed to upsert contract")?;

        Ok(())
    }

    /// Get a single contract by ticker
    pub async fn get_contract(&self, ticker: &str) -> Result<Option<OptionsContract>> {
        let filter = doc! { "ticker": ticker };
        let contract = self
            .contracts
            .find_one(filter)
            .await
            .context("Failed to find contract")?;

        Ok(contract)
    }

    /// Query contracts with filters
    pub async fn query_contracts(
        &self,
        filter: Document,
        sort: Option<Document>,
        limit: Option<i64>,
        skip: Option<u64>,
    ) -> Result<Vec<OptionsContract>> {
        let mut options = FindOptions::builder();

        if let Some(sort_doc) = sort {
            options = options.sort(sort_doc);
        }

        if let Some(lim) = limit {
            options = options.limit(lim);
        }

        if let Some(s) = skip {
            options = options.skip(s);
        }

        let mut cursor = self
            .contracts
            .find(filter)
            .with_options(options.build())
            .await
            .context("Failed to query contracts")?;

        let mut results = Vec::new();
        while cursor.advance().await? {
            results.push(cursor.deserialize_current()?);
        }

        Ok(results)
    }

    /// Get contracts by underlying ticker
    pub async fn get_by_underlying(
        &self,
        underlying: &str,
        limit: Option<i64>,
    ) -> Result<Vec<OptionsContract>> {
        let filter = doc! { "underlying_ticker": underlying };
        let sort = doc! { "volume": -1 };

        self.query_contracts(filter, Some(sort), limit, None).await
    }

    /// Get high volume contracts
    pub async fn get_high_volume(&self, min_volume: i32, limit: i64) -> Result<Vec<OptionsContract>> {
        let filter = doc! { "volume": { "$gte": min_volume } };
        let sort = doc! { "volume": -1 };

        self.query_contracts(filter, Some(sort), Some(limit), None)
            .await
    }

    /// Get contracts with unusual activity
    pub async fn get_unusual_activity(
        &self,
        min_score: f64,
        limit: i64,
    ) -> Result<Vec<OptionsContract>> {
        let filter = doc! { "unusual_activity_score": { "$gte": min_score } };
        let sort = doc! { "unusual_activity_score": -1 };

        self.query_contracts(filter, Some(sort), Some(limit), None)
            .await
    }

    /// Get total contract count
    pub async fn get_count(&self) -> Result<u64> {
        let count = self
            .contracts
            .count_documents(doc! {})
            .await
            .context("Failed to count documents")?;

        Ok(count)
    }

    /// Get database reference for advanced operations
    pub fn database(&self) -> &Database {
        &self.db
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::ContractType;
    use chrono::Utc;

    fn create_test_contract() -> OptionsContract {
        OptionsContract::new(
            "O:AAPL230120C00150000".to_string(),
            "AAPL".to_string(),
            ContractType::Call,
            150.0,
            Utc::now(),
        )
    }

    // Integration tests would require a running MongoDB instance
    #[test]
    fn test_contract_serialization() {
        let contract = create_test_contract();
        let doc = to_document(&contract);
        assert!(doc.is_ok());
    }
}
