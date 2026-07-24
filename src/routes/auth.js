const express = require('express');
const router = express.Router();
const urjaClient = require('../client/urjaClient');

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cookie = await urjaClient.login(email, password);
    res.json({
      success: true,
      message: 'Logged into Urja portal',
      sessionCookie: cookie
    });
  } catch (err) {
    res.status(401).json({
      success: false,
      error: err.message
    });
  }
});

router.get('/status', (req, res) => {
  res.json({
    authenticated: !!urjaClient.sessionCookie,
    sessionCookie: urjaClient.sessionCookie ? 'Active' : 'None'
  });
});

module.exports = router;
