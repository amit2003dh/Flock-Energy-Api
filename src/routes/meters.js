const express = require('express');
const router = express.Router();
const urjaClient = require('../client/urjaClient');
const cache = require('../utils/cache');

// Search & list meters
router.get('/', async (req, res) => {
  try {
    const q = req.query.q || '';
    const page = parseInt(req.query.page, 10) || 1;

    const cacheKey = `meters_${q}_${page}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const data = await urjaClient.searchMeters(q, page);
    cache.set(cacheKey, data, 60000);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to search meters', details: err.message });
  }
});

// Bulk export using portal's internal HMAC endpoint
router.get('/export/bulk', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;

    const cacheKey = `bulk_export_${page}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const data = await urjaClient.exportMetersBulk(page);
    cache.set(cacheKey, data, 300000);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to export meters bulk', details: err.message });
  }
});

// Single meter view (combines detail, location, and consumption in parallel)
router.get('/:id', async (req, res) => {
  try {
    const meterId = req.params.id;

    const cacheKey = `meter_${meterId}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const [details, geo, energy] = await Promise.all([
      urjaClient.getMeterDetails(meterId).catch(err => ({ error: err.message })),
      urjaClient.getMeterLocation(meterId).catch(err => ({ error: err.message })),
      urjaClient.getMeterConsumption(meterId).catch(err => ({ error: err.message }))
    ]);

    const result = {
      meterId,
      detail: details.detail || details,
      location: geo.data || geo,
      latestConsumption: energy.data || energy
    };

    cache.set(cacheKey, result, 120000);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `Failed to fetch meter ${req.params.id}`, details: err.message });
  }
});

router.get('/:id/location', async (req, res) => {
  try {
    const data = await urjaClient.getMeterLocation(req.params.id);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch meter location', details: err.message });
  }
});

router.get('/:id/consumption', async (req, res) => {
  try {
    const data = await urjaClient.getMeterConsumption(req.params.id);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch meter consumption', details: err.message });
  }
});

module.exports = router;
