import http from 'k6/http';
import { sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/* =========================
   HELPER: UUID v4
========================= */

function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/* =========================
   METRICS
========================= */

// ADD / DELETE
export const addSongSuccessRate = new Rate('add_song_success_rate');
export const deleteSongSuccessRate = new Rate('delete_song_success_rate');

export const addDuration = new Trend('add_duration_success', true);
export const deleteDuration = new Trend('delete_duration_success', true);

export const addServerError = new Rate('add_500_error');
export const deleteServerError = new Rate('delete_500_error');

export const addRateLimited = new Rate('add_429_rate');
export const deleteRateLimited = new Rate('delete_429_rate');

export const addTimeout = new Rate('add_timeout');
export const deleteTimeout = new Rate('delete_timeout');

// SNAPSHOT
export const snapshotSuccessRate = new Rate('snapshot_success_rate');
export const snapshotDuration = new Trend('snapshot_duration_success', true);

export const snapshotServerError = new Rate('snapshot_500_error');
export const snapshotClientError = new Rate('snapshot_400_error'); // ✅ NEW
export const snapshotRateLimited = new Rate('snapshot_429_rate');
export const snapshotTimeout = new Rate('snapshot_timeout');

/* =========================
   SOAK PROFILE
========================= */

export const options = {
  stages: [
    { duration: '2m', target: 20 },
  ],

  thresholds: {
    http_req_failed: ['rate<0.05'],

    add_song_success_rate: ['rate>0.9'],
    delete_song_success_rate: ['rate>0.9'],
    snapshot_success_rate: ['rate>0.9'],

    add_duration_success: ['p(95)<8000'],
    delete_duration_success: ['p(95)<5000'],
    snapshot_duration_success: ['p(95)<10000'],

    add_500_error: ['rate<0.01'],
    delete_500_error: ['rate<0.01'],
    snapshot_500_error: ['rate<0.01'],

    snapshot_400_error: ['rate<0.01'],

    add_429_rate: ['rate>=0'],
    delete_429_rate: ['rate>=0'],
    snapshot_429_rate: ['rate>=0'],
  },
};

/* =========================
   CONFIG
========================= */

const BASE_URL = null;
const QUEUE_ID = null
const SONG_ID = null;

const params = {
  headers: {
    Accept: 'application/json',
    Cookie: '',
  },
};

/* =========================
   TEST FLOW
========================= */

export default function () {

  let sessionQueueSongId = null;

  /* ---------- ADD ---------- */

  const addRes = http.post(
    `${BASE_URL}`,
    JSON.stringify({ songId: SONG_ID, username: '' }),
    {
      ...params,
      headers: { ...params.headers, 'Content-Type': 'application/json' }
    }
  );

  if (!addRes) {
    addTimeout.add(true);
  } else {

    addSongSuccessRate.add(addRes.status === 201);
    addServerError.add(addRes.status === 500);
    addRateLimited.add(addRes.status === 429);

    if (addRes.status === 201) {
      addDuration.add(addRes.timings.duration);
      try {
        const body = addRes.json();
        sessionQueueSongId = body.sessionQueueSongId || body.id || null;
      } catch (_) {}
    }

    if (addRes.status === 429) {
      sleep(5);
      return;
    }
  }

  /* ---------- DELETE (50%) ---------- */

  if (sessionQueueSongId && Math.random() < 0.5) {

    const delRes = http.post(
      `${BASE_URL}`,
      JSON.stringify({
        sessionQueueSongId,
        shouldRefund: true,
      }),
      {
        ...params,
        headers: { ...params.headers, 'Content-Type': 'application/json' }
      }
    );

    if (!delRes) {
      deleteTimeout.add(true);
    } else {

      deleteSongSuccessRate.add(delRes.status === 201);
      deleteServerError.add(delRes.status === 500);
      deleteRateLimited.add(delRes.status === 429);

      if (delRes.status === 201) {
        deleteDuration.add(delRes.timings.duration);
      }

      if (delRes.status === 429) {
        sleep(5);
        return;
      }
    }
  }

  /* ---------- SNAPSHOT (30%) ---------- */

  if (Math.random() < 0.3) {

    const formData = {
      snapId: uuidv4(),
      snapType: 'Selfie',
      snapRatio: 'Portrait',
      frameId: '8254edad-94fa-4ba7-babc-73e3b16e4022',
      galleryId: '30b2c75d-1d57-4f09-8a09-accb35da7520',
      isMirrored: false,
      rotationAngle: 0,
      zoom: 1,
      isSendLink: false,
      file: http.file('dummy image content', 'selfie.jpg', 'image/jpeg'),
    };

    const snapRes = http.post(
      `${BASE_URL}`,
      formData,
      { ...params }
    );

    if (!snapRes) {
      snapshotTimeout.add(true);
    } else {

      snapshotSuccessRate.add(snapRes.status === 201);
      snapshotServerError.add(snapRes.status === 500);
      snapshotClientError.add(snapRes.status >= 400 && snapRes.status < 500); // ✅ NEW
      snapshotRateLimited.add(snapRes.status === 429);

      if (snapRes.status === 201) {
        snapshotDuration.add(snapRes.timings.duration);
      }

      if (snapRes.status === 429) {
        sleep(5);
        return;
      }
    }
  }

  /* ---------- THINK TIME ---------- */

  sleep(20 + Math.random() * 20);
}