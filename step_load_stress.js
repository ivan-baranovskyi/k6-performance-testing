import http from 'k6/http';
import { sleep, check, group } from 'k6';
import { Rate } from 'k6/metrics';

/* =========================
   CUSTOM METRICS
   ========================= */
// Bussiness success
export const addSongSuccessRate = new Rate('add_song_success_rate');

/* =========================
   LOAD PROFILE – STEP LOAD
   ========================= */
export const options = {
  stages: [
    { duration: '5m', target: 20 },
    { duration: '5m', target: 40 },
    { duration: '5m', target: 60 },
    { duration: '5m', target: 80 },
    { duration: '5m', target: 100 },
    { duration: '5m', target: 120 },
    { duration: '5m', target: 140 },
    { duration: '5m', target: 160 },
    { duration: '5m', target: 180 },
    { duration: '5m', target: 200 },
    { duration: '5m', target: 220 },
    { duration: '5m', target: 240 },
    { duration: '5m', target: 260 },
    { duration: '5m', target: 280 },
    { duration: '5m', target: 300 },
    { duration: '5m', target: 320 },
    { duration: '5m', target: 340 },
    { duration: '5m', target: 360 },
    { duration: '5m', target: 0 },
  ],

  thresholds: {

    http_req_duration: ['p(95)<4500'],
    http_req_failed: ['rate<0.05'],
    add_song_success_rate: ['rate>0.9'], // SLA
  },
};

/* =========================
   CONFIG
   ========================= */
const BASE_URL = '';
const QUEUE_ID = '';

const params = {
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'uk',
    'Cookie': 'pod_session=J57_cDBz-X_r8Z7A_BywMQ',
  },
};

/* =========================
   TEST FLOW
   ========================= */
export default function () {
  let sessionQueueSongId = null;

  //  backend-logs
  if (__ITER === 0) {
    console.log(`[LOAD] VU=${__VU} started`);
  }

  /* ---------- ADD SONG ---------- */
  group('Add song', () => {
    const payload = JSON.stringify({
      songId: SONG_ID(),
      username: '',
    });

    const res = http.post(
      `${BASE_URL}/song-queue/${QUEUE_ID}/add`,
      payload,
      { ...params, tags: { endpoint: 'add_song' } }
    );

    // технічні чеки
    check(res, {
      'add song: response received': (r) => r !== null,
      'add song: not 5xx': (r) => r && r.status < 500,
      'add song: status 201': (r) => r && r.status === 201,
    });

    // main
    addSongSuccessRate.add(res && res.status === 201);

    // log degradation
    if (!res || res.status !== 201) {
      console.log(
        `[ADD][DEGRADE] vu=${__VU} status=${res && res.status} body=${res && res.body}`
      );
    }

    // safe JSON parse
    if (res && res.body) {
      try {
        const body = res.json();
        sessionQueueSongId =
          body.sessionQueueSongId || body.id || null;
      } catch (e) {
        sessionQueueSongId = null;
      }
    }
  });

  sleep(randomSleep(1, 3));

  /* ---------- DELETE SONG (OPTIONAL) ---------- */
  if (sessionQueueSongId && Math.random() < 0.3) {
    group('Delete song', () => {
      const delRes = http.post(
        `${BASE_URL}`,
        JSON.stringify({
          sessionQueueSongId,
          shouldRefund: true,
        }),
        { ...params, tags: { endpoint: 'delete_song' } }
      );

      check(delRes, {
        'delete song: response received': (r) => r !== null,
        'delete song: not 5xx': (r) => r && r.status < 500,
      });

      if (!delRes || delRes.status >= 400) {
        console.log(
          `[DELETE][ERROR] vu=${__VU} status=${delRes && delRes.status} body=${delRes && delRes.body}`
        );
      }
    });

    sleep(randomSleep(1, 2));
  }
}

/* =========================
   HELPERS
   ========================= */
function SONG_ID() {
  return 17214;
}

function randomSleep(min, max) {
  return Math.random() * (max - min) + min;
}