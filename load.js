import http from 'k6/http';
import { sleep, check, group } from 'k6';
import { Rate } from 'k6/metrics';

/* =========================
   CUSTOM METRICS
   ========================= */
export const addSongSuccessRate = new Rate('add_song_success_rate');

/* =========================
   LOAD PROFILE – REAL PROD LOAD
   ========================= */
export const options = {
  stages: [
    {duration: '30s', target: 275},
    {duration: '5m', target: 275},
    {duration: '30s', target: 0}
  ],
 
  thresholds: {
    http_req_duration: ['p(95)<4500'],
    http_req_failed: ['rate<0.05'],
    add_song_success_rate: ['rate>0.9'],
  },
};

/* =========================
   CONFIG
   ========================= */
const BASE_URL = null;
const QUEUE_ID = null;

const params = {
  headers: {
    'Content-Type': '',
    'Accept': '',
    'Accept-Language': '',
    'Cookie': '',
  },
};

/* =========================
   TEST FLOW
   ========================= */
export default function () {
  let sessionQueueSongId = null;

  /* ---------- ADD SONG ---------- */
  group('Add song', () => {
    const res = http.post(
      `${BASE_URL}`,
      JSON.stringify({
        songId: SONG_ID(),
        username: '',
      }),
      { ...params, tags: { endpoint: 'add_song' } }
    );

    check(res, {
      'add song: response received': (r) => r !== null,
      'add song: not 5xx': (r) => r && r.status < 500,
      'add song: status 201': (r) => r && r.status === 201,
    });

    addSongSuccessRate.add(res && res.status === 201);

    if (!res || res.status !== 201) {
      console.log(
        `[ADD][DEGRADE] vu=${__VU} status=${res && res.status}`
      );
    }

    if (res && res.body) {
      try {
        const body = res.json();
        sessionQueueSongId =
          body.sessionQueueSongId || body.id || null;
      } catch (_) {
        sessionQueueSongId = null;
      }
    }
  });

  /* ---------- THINK TIME ---------- */
  sleep(randomThinkTime());

  /* ---------- DELETE SONG ---------- */
  if (sessionQueueSongId && Math.random() < 0.2) {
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
    });
  }

  sleep(randomThinkTime());
}

/* =========================
   HELPERS
   ========================= */
function SONG_ID() {
  return 17214;
}

function randomThinkTime() {
  return 20 + Math.random() * 20;
}