use governor::{
    clock::DefaultClock,
    state::{InMemoryState, NotKeyed},
    Quota, RateLimiter,
};
use nonzero_ext::nonzero;
use std::num::NonZeroU32;
use std::sync::Arc;
use std::time::Duration;

/// Rate limiter for Polygon.io API
/// Free tier: 5 calls/min
/// Paid tier: varies (typically 100-1000 calls/min for options)
pub struct PolygonRateLimiter {
    limiter: Arc<RateLimiter<NotKeyed, InMemoryState, DefaultClock>>,
}

impl PolygonRateLimiter {
    /// Create a new rate limiter with specified requests per minute
    pub fn new(requests_per_minute: u32) -> Self {
        let quota = Quota::per_minute(NonZeroU32::new(requests_per_minute).unwrap_or(nonzero!(100u32)));
        let limiter = Arc::new(RateLimiter::direct(quota));
        Self { limiter }
    }

    /// Create a conservative rate limiter for free tier
    pub fn free_tier() -> Self {
        Self::new(5)
    }

    /// Create a rate limiter for paid tier
    pub fn paid_tier() -> Self {
        Self::new(500)
    }

    /// Wait until a request can be made
    pub async fn wait(&self) {
        self.limiter.until_ready().await;
    }

    /// Check if a request can be made immediately
    pub fn check(&self) -> bool {
        self.limiter.check().is_ok()
    }
}

/// Backoff strategy for handling rate limit errors
pub struct AdaptiveBackoff {
    current_delay: Duration,
    min_delay: Duration,
    max_delay: Duration,
    multiplier: f64,
    jitter: f64,
}

impl AdaptiveBackoff {
    pub fn new() -> Self {
        Self {
            current_delay: Duration::from_millis(100),
            min_delay: Duration::from_millis(10),
            max_delay: Duration::from_secs(60),
            multiplier: 2.0,
            jitter: 0.3,
        }
    }

    /// Called when a rate limit error is encountered
    pub fn on_rate_limit(&mut self) -> Duration {
        // Add jitter to prevent thundering herd
        let jitter_factor = 1.0 + (rand_jitter() * 2.0 - 1.0) * self.jitter;
        let delay = self.current_delay.mul_f64(jitter_factor);

        // Increase delay for next time
        self.current_delay = Duration::from_secs_f64(
            (self.current_delay.as_secs_f64() * self.multiplier).min(self.max_delay.as_secs_f64()),
        );

        delay
    }

    /// Called when a request succeeds
    pub fn on_success(&mut self) {
        // Gradually decrease delay
        self.current_delay = Duration::from_secs_f64(
            (self.current_delay.as_secs_f64() / self.multiplier).max(self.min_delay.as_secs_f64()),
        );
    }

    /// Reset to initial state
    pub fn reset(&mut self) {
        self.current_delay = Duration::from_millis(100);
    }

    pub fn current_delay(&self) -> Duration {
        self.current_delay
    }
}

impl Default for AdaptiveBackoff {
    fn default() -> Self {
        Self::new()
    }
}

/// Simple jitter function without external dependencies
fn rand_jitter() -> f64 {
    use std::time::SystemTime;
    let nanos = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .subsec_nanos();
    (nanos % 1000) as f64 / 1000.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_backoff_increases() {
        let mut backoff = AdaptiveBackoff::new();
        let initial = backoff.current_delay();
        backoff.on_rate_limit();
        assert!(backoff.current_delay() > initial);
    }

    #[test]
    fn test_backoff_decreases_on_success() {
        let mut backoff = AdaptiveBackoff::new();
        backoff.on_rate_limit();
        backoff.on_rate_limit();
        let after_errors = backoff.current_delay();
        backoff.on_success();
        assert!(backoff.current_delay() < after_errors);
    }
}
