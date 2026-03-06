# k6 Performance Testing Project

Performance testing suite for API endpoints using **k6**.

The project simulates realistic user behavior such as adding and removing songs from a queue and measures system performance under different load conditions.

## Tech Stack

- k6
- JavaScript
- REST API
- JSON

## Test Types

This repository includes several performance testing scenarios:

### Load Test
Simulates realistic production load with ramp-up, steady state, and ramp-down phases.

Purpose:
- Validate system performance under expected traffic
- Measure response times and success rates

### Step Load Test
Gradually increases the number of virtual users to identify system capacity limits.

Purpose:
- Identify performance degradation points
- Determine maximum stable throughput

### Stress Test
Pushes the system beyond normal capacity to observe failure behavior.

Purpose:
- Identify breaking points
- Analyze error rates and recovery behavior

### Soak Test
Runs the system under constant load for a long duration.

Purpose:
- Detect memory leaks
- Evaluate system stability over time

## Metrics Collected

The tests collect both **technical** and **business metrics**.

### Technical Metrics
- Response time (p95 latency)
- Request failure rate
- Server errors (500)
- Rate limiting (429)
- Timeouts

### Business Metrics
- Successful song additions
- Successful song deletions

Custom k6 metrics are implemented using:

- Rate
- Trend

## Example Test Flow

Typical simulated user scenario:

1. Add song to queue
2. Extract sessionQueueSongId from response
3. Optionally delete the song from queue
4. Wait (think time)
5. Repeat

This flow simulates real user interaction patterns.

