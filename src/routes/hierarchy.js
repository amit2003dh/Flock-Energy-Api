const express = require('express');
const router = express.Router();
const urjaClient = require('../client/urjaClient');
const cache = require('../utils/cache');

// Reconstructs the grid network tree from meter bulk metadata
router.get('/', async (req, res) => {
  try {
    const cacheKey = 'hierarchy_tree';
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const exportData = await urjaClient.exportMetersBulk(1);
    const meters = exportData.data || [];

    const tree = {};

    for (const m of meters) {
      const h = m.hierarchy || {};
      const zone = h.zone?.name || 'Unknown Zone';
      const circle = h.circle?.name || 'Unknown Circle';
      const division = h.division?.name || 'Unknown Division';
      const subdivision = h.subdivision?.name || 'Unknown Subdivision';
      const substation = h.substation?.name || 'Unknown Substation';
      const feeder = h.feeder?.name || 'Unknown Feeder';
      const dt = h.dt?.code || m.dtCode || 'Unknown DT';

      if (!tree[zone]) tree[zone] = {};
      if (!tree[zone][circle]) tree[zone][circle] = {};
      if (!tree[zone][circle][division]) tree[zone][circle][division] = {};
      if (!tree[zone][circle][division][subdivision]) tree[zone][circle][division][subdivision] = {};
      if (!tree[zone][circle][division][subdivision][substation]) tree[zone][circle][division][subdivision][substation] = {};
      if (!tree[zone][circle][division][subdivision][substation][feeder]) tree[zone][circle][division][subdivision][substation][feeder] = {};
      if (!tree[zone][circle][division][subdivision][substation][feeder][dt]) tree[zone][circle][division][subdivision][substation][feeder][dt] = [];

      tree[zone][circle][division][subdivision][substation][feeder][dt].push({
        meterId: m.meterId,
        serialNo: m.serialNo,
        make: m.make,
        installStatus: m.installStatus
      });
    }

    const result = {
      totalMeters: meters.length,
      hierarchy: tree
    };

    cache.set(cacheKey, result, 300000);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to build hierarchy tree', details: err.message });
  }
});

module.exports = router;
