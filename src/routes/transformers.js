const express = require('express');
const router = express.Router();
const urjaClient = require('../client/urjaClient');
const cache = require('../utils/cache');

router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;

    const cacheKey = `transformers_${page}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const data = await urjaClient.getTransformers(page);
    cache.set(cacheKey, data, 120000);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch transformers', details: err.message });
  }
});

module.exports = router;
