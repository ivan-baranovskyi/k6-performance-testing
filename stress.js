import http from 'k6/http';
import { sleep, check, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/* =========================
   METRICS
   ========================= */

// Business success
export const addSuccess = new Rate('add_success');
export const deleteSuccess = new Rate('delete_success');

// 500 errors
export const add500 = new Rate('add_500_error');
export const delete500 = new Rate('delete_500_error');

// 429 rate limit
export const add429 = new Rate('add_429');
export const delete429 = new Rate('delete_429');

// timeout
export const addTimeout = new Rate('add_timeout');
export const deleteTimeout = new Rate('delete_timeout');

// latency  201
export const addDuration = new Trend('add_duration_success', true);
export const deleteDuration = new Trend('delete_duration_success', true);

/* =========================
   STRESS PROFILE 
   ========================= */

export const options = {
  stages: [
    { duration: '2m', target: 150 },
    { duration: '2m', target: 300 },
    { duration: '2m', target: 400 },
    { duration: '2m', target: 500 }, //max
    { duration: '2m', target: 0 },
  ],

  thresholds: {
    http_req_failed: ['rate<0.3'], // stress 

    add_500_error: ['rate<0.05'],
    delete_500_error: ['rate<0.05'],

    add_duration_success: ['p(95)<10000'],
    delete_duration_success: ['p(95)<7000'],
  },
};

/* =========================
   CONFIG
   ========================= */

const BASE_URL = 'https://api-stage.stage123.xyz';
const QUEUE_ID = 8799;
const SONG_ID = 17213;

const params = {
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Cookie': 'pod_session=vMg80RNRckT3eQpnSGm3GQ',
  },
};

/* =========================
   TEST FLOW
   ========================= */

export default function () {

  let sessionQueueSongId = null;

  /* ---------- ADD ---------- */

  const res = http.post(
    `${BASE_URL}/song-queue/${QUEUE_ID}/add`,
    JSON.stringify({
      songId: SONG_ID,
      username: '',
    }),
    params
  );

  if (!res) {
    addTimeout.add(1);
    console.log(`[STRESS][ADD][TIMEOUT] vu=${__VU}`);
    return;
  }

  if (res.status === 201) {
    addSuccess.add(1);
    addDuration.add(res.timings.duration);
  } else {
    addSuccess.add(0);
  }

  if (res.status === 500) {
    add500.add(1);
    console.log(`[STRESS][ADD][500] vu=${__VU}`);
  }

  if (res.status === 429) {
    add429.add(1);
    console.log(`[STRESS][ADD][429] vu=${__VU}`);
  }

  if (res.status !== 201) {
    console.log(`[STRESS][ADD][FAIL] vu=${__VU} status=${res.status}`);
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
      `${BASE_URL}/booking/deactivate-session-record`,
      JSON.stringify({
        sessionQueueSongId,
        shouldRefund: true,
      }),
      params
    );

    if (!delRes) {
      deleteTimeout.add(1);
      console.log(`[STRESS][DELETE][TIMEOUT] vu=${__VU}`);
    } else {

      if (delRes.status === 201) {
        deleteSuccess.add(1);
        deleteDuration.add(delRes.timings.duration);
      } else {
        deleteSuccess.add(0);
      }

      if (delRes.status === 500) {
        delete500.add(1);
        console.log(`[STRESS][DELETE][500] vu=${__VU}`);
      }

      if (delRes.status === 429) {
        delete429.add(1);
        console.log(`[STRESS][DELETE][429] vu=${__VU}`);
      }

      if (delRes.status !== 201) {
        console.log(`[STRESS][DELETE][FAIL] vu=${__VU} status=${delRes.status}`);
      }
    }
  }

  // think time
  sleep(0.5);
}