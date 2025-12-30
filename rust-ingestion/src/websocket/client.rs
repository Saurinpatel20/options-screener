use anyhow::{Context, Result};
use backoff::backoff::Backoff;
use backoff::ExponentialBackoff;
use futures_util::{SinkExt, StreamExt};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc;
use tokio::time::timeout;
use tokio_tungstenite::{connect_async, tungstenite::Message};
use tracing::{error, info, warn};

use super::messages::{AuthMessage, PolygonMessage, SubscribeMessage};

const POLYGON_WS_URL: &str = "wss://socket.polygon.io/options";
const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(30);
const MESSAGE_TIMEOUT: Duration = Duration::from_secs(60);

pub struct PolygonClient {
    api_key: String,
    message_tx: mpsc::Sender<PolygonMessage>,
}

impl PolygonClient {
    pub fn new(api_key: String, message_tx: mpsc::Sender<PolygonMessage>) -> Self {
        Self { api_key, message_tx }
    }

    pub async fn run(self: Arc<Self>) {
        let mut backoff = ExponentialBackoff {
            initial_interval: Duration::from_secs(1),
            max_interval: Duration::from_secs(60),
            max_elapsed_time: None, // Never give up
            ..Default::default()
        };

        loop {
            match self.connect_and_stream().await {
                Ok(_) => {
                    info!("WebSocket connection closed normally");
                    backoff.reset();
                }
                Err(e) => {
                    error!("WebSocket error: {:?}", e);
                }
            }

            // Wait before reconnecting
            if let Some(duration) = backoff.next_backoff() {
                warn!("Reconnecting in {:?}...", duration);
                tokio::time::sleep(duration).await;
            }
        }
    }

    async fn connect_and_stream(&self) -> Result<()> {
        info!("Connecting to Polygon.io WebSocket...");

        let (ws_stream, _) = connect_async(POLYGON_WS_URL)
            .await
            .context("Failed to connect to Polygon.io WebSocket")?;

        let (mut write, mut read) = ws_stream.split();

        // Authenticate
        let auth_msg = AuthMessage::new(&self.api_key);
        let auth_json = serde_json::to_string(&auth_msg)?;
        write.send(Message::Text(auth_json)).await?;

        // Wait for auth confirmation
        let auth_response = timeout(Duration::from_secs(10), read.next())
            .await
            .context("Auth timeout")?
            .context("No auth response")?
            .context("Auth message error")?;

        if let Message::Text(text) = auth_response {
            info!("Auth response: {}", text);
            if text.contains("auth_failed") {
                anyhow::bail!("Authentication failed");
            }
        }

        // Subscribe to all options data
        let subscribe_msg = SubscribeMessage::all_options();
        let subscribe_json = serde_json::to_string(&subscribe_msg)?;
        write.send(Message::Text(subscribe_json)).await?;
        info!("Subscribed to all options channels");

        // Spawn heartbeat task
        let (heartbeat_tx, mut heartbeat_rx) = mpsc::channel::<()>(1);
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(HEARTBEAT_INTERVAL);
            loop {
                interval.tick().await;
                if heartbeat_tx.send(()).await.is_err() {
                    break;
                }
            }
        });

        // Message processing loop
        let mut messages_received = 0u64;
        let mut last_log = std::time::Instant::now();

        loop {
            tokio::select! {
                // Handle incoming messages
                msg_result = timeout(MESSAGE_TIMEOUT, read.next()) => {
                    let msg = match msg_result {
                        Ok(Some(Ok(msg))) => msg,
                        Ok(Some(Err(e))) => {
                            error!("WebSocket error: {:?}", e);
                            break;
                        }
                        Ok(None) => {
                            info!("WebSocket closed by server");
                            break;
                        }
                        Err(_) => {
                            warn!("Message timeout, connection may be stale");
                            break;
                        }
                    };

                    match msg {
                        Message::Text(text) => {
                            self.process_message(&text).await;
                            messages_received += 1;
                        }
                        Message::Ping(data) => {
                            if write.send(Message::Pong(data)).await.is_err() {
                                break;
                            }
                        }
                        Message::Close(_) => {
                            info!("Received close frame");
                            break;
                        }
                        _ => {}
                    }
                }

                // Send periodic ping
                _ = heartbeat_rx.recv() => {
                    if write.send(Message::Ping(vec![])).await.is_err() {
                        break;
                    }
                }
            }

            // Log stats periodically
            if last_log.elapsed() >= Duration::from_secs(10) {
                let rate = messages_received as f64 / last_log.elapsed().as_secs_f64();
                info!(
                    "Processed {} messages ({:.0}/sec)",
                    messages_received, rate
                );
                messages_received = 0;
                last_log = std::time::Instant::now();
            }
        }

        Ok(())
    }

    async fn process_message(&self, text: &str) {
        // Polygon sends arrays of messages
        let messages: Vec<PolygonMessage> = match serde_json::from_str(text) {
            Ok(msgs) => msgs,
            Err(_) => {
                // Try parsing as single message
                match serde_json::from_str::<PolygonMessage>(text) {
                    Ok(msg) => vec![msg],
                    Err(e) => {
                        if !text.contains("status") {
                            warn!("Failed to parse message: {} - {}", e, &text[..text.len().min(100)]);
                        }
                        return;
                    }
                }
            }
        };

        for msg in messages {
            match &msg {
                PolygonMessage::Status(status) => {
                    info!("Status: {} - {}", status.status, status.message);
                }
                _ => {
                    if self.message_tx.send(msg).await.is_err() {
                        error!("Failed to send message to processor");
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_subscribe_message() {
        let msg = SubscribeMessage::all_options();
        let json = serde_json::to_string(&msg).unwrap();
        assert!(json.contains("subscribe"));
        assert!(json.contains("A.*"));
    }

    #[test]
    fn test_subscribe_for_underlying() {
        let msg = SubscribeMessage::for_underlying("AAPL");
        let json = serde_json::to_string(&msg).unwrap();
        assert!(json.contains("O:AAPL"));
    }
}
