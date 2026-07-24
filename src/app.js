const express = require('express');
const cors = require('cors');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const openapiSpec = require('../openapi.json');

const authRoutes = require('./routes/auth');
const meterRoutes = require('./routes/meters');
const transformerRoutes = require('./routes/transformers');
const hierarchyRoutes = require('./routes/hierarchy');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple logger
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Swagger documentation
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));

app.get('/openapi.json', (req, res) => {
  res.sendFile(path.join(__dirname, '../openapi.json'));
});

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/meters', meterRoutes);
app.use('/api/v1/transformers', transformerRoutes);
app.use('/api/v1/hierarchy', hierarchyRoutes);

app.get('/', (req, res) => {
  res.json({
    service: 'Flock Energy - Urja Meter Ops API',
    status: 'ok',
    docs: '/docs',
    endpoints: [
      'POST /api/v1/auth/login',
      'GET  /api/v1/auth/status',
      'GET  /api/v1/meters',
      'GET  /api/v1/meters/:id',
      'GET  /api/v1/meters/:id/location',
      'GET  /api/v1/meters/:id/consumption',
      'GET  /api/v1/meters/export/bulk',
      'GET  /api/v1/transformers',
      'GET  /api/v1/hierarchy'
    ]
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error', message: err.message });
});

module.exports = app;
