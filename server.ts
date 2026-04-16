import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs';

dotenv.config();

// Simple file-based store for orders to survive server restarts
const DB_FILE = path.join(process.cwd(), 'orders.json');
let ordersDB = new Map<string, any>();

try {
  if (fs.existsSync(DB_FILE)) {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    ordersDB = new Map(Object.entries(JSON.parse(data)));
  }
} catch (e) {
  console.error('Failed to load orders DB:', e);
}

function saveOrdersDB() {
  try {
    const obj = Object.fromEntries(ordersDB);
    fs.writeFileSync(DB_FILE, JSON.stringify(obj, null, 2));
  } catch (e) {
    console.error('Failed to save orders DB:', e);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON bodies
  app.use(express.json());

  // --- MONGIKE API INTEGRATION ---
  const MONGIKE_API_KEY = process.env.MONGIKE_API_KEY || '';
  const MONGIKE_BASE_URL = 'https://mongike.com/api/v1';
  
  // The APP_URL is provided by the environment (Cloud Run)
  // We use it to construct the webhook URL so Mongike can notify us
  const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;

  // 1. Initiate Payment Endpoint
  app.post('/api/pay', async (req, res) => {
    try {
      const { amount, phone, name, email } = req.body;

      if (!amount || !phone) {
        return res.status(400).json({ error: 'Amount and phone are required' });
      }

      if (!MONGIKE_API_KEY) {
        return res.status(500).json({ error: 'MONGIKE_API_KEY is not configured in the environment' });
      }

      // Generate a unique order ID
      const orderId = `ORDER-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

      const payload = {
        order_id: orderId,
        amount: Number(amount),
        buyer_phone: phone, // e.g., "255712345678"
        buyer_name: name || 'Guest',
        buyer_email: email || 'guest@example.com',
        fee_payer: 'MERCHANT',
        webhook_url: `${APP_URL}/api/webhook`
      };

      console.log('Initiating payment with Mongike:', payload);

      const response = await fetch(`${MONGIKE_BASE_URL}/payments/mobile-money/tanzania`, {
        method: 'POST',
        headers: {
          'x-api-key': MONGIKE_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        console.error('Mongike API Error:', data);
        return res.status(response.status).json({ error: data.message || 'Payment initiation failed', details: data });
      }

      // Save the order to our "database" with initial status
      ordersDB.set(orderId, {
        ...payload,
        status: data.data?.status || 'PENDING',
        gateway_ref: data.data?.gateway_ref,
        created_at: new Date().toISOString()
      });
      saveOrdersDB();

      res.status(201).json({
        message: 'Payment initiated successfully',
        orderId: orderId,
        mongikeResponse: data
      });

    } catch (error) {
      console.error('Error initiating payment:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // 2. Webhook Handler (Callback from Mongike)
  app.post('/api/webhook', (req, res) => {
    try {
      const payload = req.body;
      console.log('Received Mongike Webhook:', payload);

      const { order_id, payment_status, reference } = payload;

      if (order_id && ordersDB.has(order_id)) {
        // Update the order status in our database
        const order = ordersDB.get(order_id);
        order.status = payment_status;
        order.reference = reference;
        order.updated_at = new Date().toISOString();
        
        ordersDB.set(order_id, order);
        saveOrdersDB();
        console.log(`Order ${order_id} updated to status: ${payment_status}`);
      }

      // Always respond with 200 OK to acknowledge receipt of the webhook
      res.status(200).json({ received: true });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // 3. Get Order Status (For the frontend to poll)
  app.get('/api/status/:orderId', (req, res) => {
    const { orderId } = req.params;
    
    if (ordersDB.has(orderId)) {
      const order = ordersDB.get(orderId);
      res.json({ status: order.status, order });
    } else {
      res.status(404).json({ error: 'Order not found' });
    }
  });

  // 4. Get Wallet Balance
  app.get('/api/wallet/balance', async (req, res) => {
    try {
      if (!MONGIKE_API_KEY) {
        return res.status(500).json({ error: 'MONGIKE_API_KEY is not configured' });
      }

      const response = await fetch(`${MONGIKE_BASE_URL}/wallet/balance`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${MONGIKE_API_KEY}` // Note: Docs say Bearer <token>, assuming API key is used here or a separate token
        }
      });

      const data = await response.json();
      
      if (!response.ok) {
        return res.status(response.status).json({ error: data.message || 'Failed to fetch balance', details: data });
      }

      res.json(data);
    } catch (error) {
      console.error('Error fetching balance:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // 5. Get Wallet History
  app.get('/api/wallet/history', async (req, res) => {
    try {
      if (!MONGIKE_API_KEY) {
        return res.status(500).json({ error: 'MONGIKE_API_KEY is not configured' });
      }

      const response = await fetch(`${MONGIKE_BASE_URL}/wallet/history`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${MONGIKE_API_KEY}`
        }
      });

      const data = await response.json();
      
      if (!response.ok) {
        return res.status(response.status).json({ error: data.message || 'Failed to fetch history', details: data });
      }

      res.json(data);
    } catch (error) {
      console.error('Error fetching history:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // --- VITE MIDDLEWARE FOR DEVELOPMENT & STATIC SERVING FOR PRODUCTION ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
