import http from 'k6/http';
import { sleep, check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/* =========================
   METRICS
========================= */

// Business success
export const addSongSuccessRate = new Rate('add_song_success_rate');
export const deleteSongSuccessRate = new Rate('delete_song_success_rate');

// Rate limit
export const addRateLimited = new Rate('add_rate_limited');
export const deleteRateLimited = new Rate('delete_rate_limited');

// 500 error
export const addServerError = new Rate('add_500_error');
export const deleteServerError = new Rate('delete_500_error');

// Timeout
export const addTimeout = new Rate('add_timeout');
export const deleteTimeout = new Rate('delete_timeout');

// LATENCY 
export const addDuration = new Trend('add_duration_success', true);
export const deleteDuration = new Trend('delete_duration_success', true);

/* =========================
   SOAK PROFILE
========================= */

export const options = {
  stages: [
    { duration: '15m', target: 150 },
    { duration: '3h', target: 150 },
    { duration: '10m', target: 0 },
  ],

  thresholds: {
    http_req_failed: ['rate<0.05'],
    add_song_success_rate: ['rate>0.9'],
    delete_song_success_rate: ['rate>0.9'],
    add_duration_success: ['p(95)<8000'],
    delete_duration_success: ['p(95)<5000'],
    add_500_error: ['rate<0.01'],
    delete_500_error: ['rate<0.01'],
  },
};

/* =========================
   CONFIG
========================= */

const BASE_URL = 'https://api-stage.stage123.xyz';
const QUEUE_ID = 8800;
const SONG_ID = 17214;

const params = {
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Cookie: ''
  },
};

/* =========================
   TEST FLOW
========================= */

export default function () {
  let sessionQueueSongId = null;

  /* ---------- ADD ---------- */

  const res = http.post(
    `${BASE_URL}`,
    JSON.stringify({ songId: SONG_ID, username: '' }),
    params
  );

  check(res, {
    'add: response received': (r) => r !== null,
    'add: status 201': (r) => r && r.status === 201,
  });

  if (!res) {
    addTimeout.add(1);
    console.log(`[SOAK][ADD][TIMEOUT] vu=${__VU}`);
    sleep(2);
    return;
  }

  if (res.status === 201) {
    addSongSuccessRate.add(1);
    addDuration.add(res.timings.duration);
  } else {
    addSongSuccessRate.add(0);
  }

  if (res.status === 429) {
    addRateLimited.add(1);

    const retryAfter =
      res.headers['Retry-After']
        ? parseInt(res.headers['Retry-After'])
        : 5;

    console.log(
      `[SOAK][ADD][429] vu=${__VU} sleeping=${retryAfter}s`
    );

    sleep(retryAfter);
    return;
  }

  if (res.status === 500) {
    addServerError.add(1);
    console.log(`[SOAK][ADD][500] vu=${__VU}`);
  }

  if (res.status !== 201) {
    console.log(`[SOAK][ADD][FAIL] vu=${__VU} status=${res.status}`);
  }

  try {
    const body = res.json();
    sessionQueueSongId = body.sessionQueueSongId || body.id || null;
  } catch (_) {
    sessionQueueSongId = null;
  }

  /* ---------- DELETE (50%) ---------- */

  if (sessionQueueSongId && Math.random() < 0.5) {

    const delRes = http.post(
      `${BASE_URL}`,
      JSON.stringify({
        sessionQueueSongId,
        shouldRefund: true,
      }),
      params
    );

    check(delRes, {
      'delete: response received': (r) => r !== null,
      'delete: status 201': (r) => r && r.status === 201,
    });

    if (!delRes) {
      deleteTimeout.add(1);
      console.log(`[SOAK][DELETE][TIMEOUT] vu=${__VU}`);
      sleep(2);
      return;
    }

    if (delRes.status === 201) {
      deleteSongSuccessRate.add(1);
      deleteDuration.add(delRes.timings.duration);
    } else {
      deleteSongSuccessRate.add(0);
    }

    if (delRes.status === 429) {
      deleteRateLimited.add(1);

      const retryAfter =
        delRes.headers['Retry-After']
          ? parseInt(delRes.headers['Retry-After'])
          : 5;

      console.log(
        `[SOAK][DELETE][429] vu=${__VU} sleeping=${retryAfter}s`
      );

      sleep(retryAfter);
      return;
    }

    if (delRes.status === 500) {
      deleteServerError.add(1);
      console.log(`[SOAK][DELETE][500] vu=${__VU}`);
    }

    if (delRes.status !== 201) {
      console.log(`[SOAK][DELETE][FAIL] vu=${__VU} status=${delRes.status}`);
    }
  }

  /* ---------- THINK TIME ---------- */

  sleep(20 + Math.random() * 20);
}