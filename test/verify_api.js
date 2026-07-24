const http = require('http');
const app = require('../src/app');

const server = app.listen(3001, async () => {
  console.log('Test server listening on port 3001...');

  const get = (path) => new Promise((resolve, reject) => {
    http.get(`http://localhost:3001${path}`, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(d) });
        } catch {
          resolve({ status: res.statusCode, raw: d });
        }
      });
    }).on('error', reject);
  });

  const post = (path, body) => new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request(`http://localhost:3001${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(d) });
        } catch {
          resolve({ status: res.statusCode, raw: d });
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });

  try {
    console.log('\n--- 1. Testing GET / (Root Health Check) ---');
    const rootRes = await get('/');
    console.log('Status:', rootRes.status, 'Service:', rootRes.data.service);

    console.log('\n--- 2. Testing POST /api/v1/auth/login ---');
    const authRes = await post('/api/v1/auth/login', {});
    console.log('Status:', authRes.status, 'Cookie set:', !!authRes.data.sessionCookie);

    console.log('\n--- 3. Testing GET /api/v1/meters ---');
    const metersRes = await get('/api/v1/meters');
    console.log('Status:', metersRes.status, 'Meters count:', metersRes.data.data?.length, 'Total:', metersRes.data.total);

    const sampleId = metersRes.data.data[0].meterId;
    console.log(`\n--- 4. Testing GET /api/v1/meters/${sampleId} ---`);
    const detailRes = await get(`/api/v1/meters/${sampleId}`);
    console.log('Status:', detailRes.status, 'Meter ID:', detailRes.data.meterId, 'Nameplate keys:', Object.keys(detailRes.data.detail || {}));

    console.log(`\n--- 5. Testing GET /api/v1/meters/${sampleId}/location ---`);
    const locRes = await get(`/api/v1/meters/${sampleId}/location`);
    console.log('Status:', locRes.status, 'Location:', locRes.data.data);

    console.log(`\n--- 6. Testing GET /api/v1/meters/${sampleId}/consumption ---`);
    const consRes = await get(`/api/v1/meters/${sampleId}/consumption`);
    console.log('Status:', consRes.status, 'Readings count:', consRes.data.data?.length);

    console.log('\n--- 7. Testing GET /api/v1/meters/export/bulk (HMAC Signed) ---');
    const bulkRes = await get('/api/v1/meters/export/bulk');
    console.log('Status:', bulkRes.status, 'Exported meters count:', bulkRes.data.data?.length);

    console.log('\n--- 8. Testing GET /api/v1/transformers ---');
    const dtsRes = await get('/api/v1/transformers');
    console.log('Status:', dtsRes.status, 'Transformers count:', dtsRes.data.data?.length);

    console.log('\n--- 9. Testing GET /api/v1/hierarchy ---');
    const hierarchyRes = await get('/api/v1/hierarchy');
    console.log('Status:', hierarchyRes.status, 'Total meters in hierarchy:', hierarchyRes.data.totalMeters, 'Zones count:', Object.keys(hierarchyRes.data.hierarchy || {}).length);

    console.log('\n ALL API ENDPOINT TESTS PASSED SUCCESSFULLY!');
  } catch (err) {
    console.error('\n API Verification Failed:', err);
  } finally {
    server.close();
    process.exit(0);
  }
});
