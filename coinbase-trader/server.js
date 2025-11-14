import express from 'express';
import cors from 'cors';
import axios from 'axios';
import * as jose from 'jose';
import crypto from 'crypto';

const app = express();
const PORT = 3001;

const API_BASE_URL = 'https://api.coinbase.com';

// Store credentials per request (passed from frontend)
let currentCredentials = {
  keyName: null,
  keyId: null,
  privateKey: null,
};

// Cache for the private key
let cachedPrivateKeyObj = null;

// Enable CORS for all routes
app.use(cors());
app.use(express.json());

// SEC1 to PKCS8 conversion functions
function buildDerLength(length) {
  if (length < 128) {
    return Buffer.from([length]);
  }
  const lengthBytes = [];
  while (length > 0) {
    lengthBytes.unshift(length & 0xff);
    length >>= 8;
  }
  return Buffer.from([0x80 | lengthBytes.length, ...lengthBytes]);
}

function buildDerSequence(items) {
  const totalLength = items.reduce((acc, item) => acc + item.length, 0);
  const content = Buffer.concat(items);
  const length = buildDerLength(content.length);
  return Buffer.concat([Buffer.from([0x30]), length, content]);
}

function buildDerOctetString(data) {
  const length = buildDerLength(data.length);
  return Buffer.concat([Buffer.from([0x04]), length, data]);
}

function sec1ToPkcs8(sec1Pem) {
  const match = sec1Pem.match(/-----BEGIN EC PRIVATE KEY-----\s*([\s\S]*?)\s*-----END EC PRIVATE KEY-----/);
  if (!match || !match[1]) {
    throw new Error('Invalid SEC1 key format');
  }

  const base64Data = match[1].replace(/\s/g, '');
  const sec1Bytes = Buffer.from(base64Data, 'base64');

  // Build PKCS8 structure
  const algorithmOid = Buffer.from([0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01]); // ecPublicKey
  const curveOid = Buffer.from([0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07]); // prime256v1 (P-256)

  const algorithmSeq = buildDerSequence([algorithmOid, curveOid]);
  const version = Buffer.from([0x02, 0x01, 0x00]); // INTEGER 0
  const privateKeyOctetString = buildDerOctetString(sec1Bytes);

  const pkcs8Seq = buildDerSequence([version, algorithmSeq, privateKeyOctetString]);

  const pkcs8Base64 = pkcs8Seq.toString('base64');
  const pkcs8Pem = `-----BEGIN PRIVATE KEY-----\n${pkcs8Base64.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----`;

  return pkcs8Pem;
}

// Generate JWT
async function generateJWT(method, requestPath) {
  try {
    if (!currentCredentials.privateKey || !currentCredentials.keyName) {
      throw new Error('Credentials not set. Please provide API credentials.');
    }

    let privateKeyObj = cachedPrivateKeyObj;

    if (!privateKeyObj) {
      try {
        privateKeyObj = await jose.importPKCS8(currentCredentials.privateKey, 'ES256');
      } catch (pkcs8Error) {
        const pkcs8Pem = sec1ToPkcs8(currentCredentials.privateKey);
        privateKeyObj = await jose.importPKCS8(pkcs8Pem, 'ES256');
      }
      cachedPrivateKeyObj = privateKeyObj;
    }

    const uri = `${method} api.coinbase.com${requestPath}`;

    const payload = {
      sub: currentCredentials.keyName,
      iss: 'cdp',
      nbf: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 120,
      uri: uri,
    };

    const nonce = crypto.randomBytes(16).toString('hex');

    const jwt = await new jose.SignJWT(payload)
      .setProtectedHeader({
        alg: 'ES256',
        kid: currentCredentials.keyName,
        nonce: nonce
      })
      .sign(privateKeyObj);

    console.log('JWT Payload:', payload);
    console.log('JWT Header:', { alg: 'ES256', kid: currentCredentials.keyName });

    return jwt;
  } catch (error) {
    console.error('JWT Generation Error:', error.message);
    throw error;
  }
}

// Endpoint to set credentials
app.post('/auth/set-credentials', (req, res) => {
  try {
    const { keyName, privateKey } = req.body;

    if (!keyName || !privateKey) {
      return res.status(400).json({
        error: 'Missing required credentials: keyName, privateKey',
      });
    }

    if (!privateKey.includes('BEGIN EC PRIVATE KEY')) {
      return res.status(400).json({
        error: 'Invalid private key format. Must be an EC private key.',
      });
    }

    currentCredentials = {
      keyName,
      privateKey,
    };

    // Clear cached private key when new credentials are set
    cachedPrivateKeyObj = null;

    console.log('[Auth] Credentials set successfully');
    res.json({ success: true, message: 'Credentials set successfully' });
  } catch (error) {
    console.error('Auth Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Proxy endpoint - catch all routes starting with /api
app.use('/api', async (req, res) => {
  try {
    const endpoint = req.originalUrl;
    const method = req.method;
    const jwt = await generateJWT(method, endpoint);

    const headers = {
      'Authorization': `Bearer ${jwt}`,
      'Content-Type': 'application/json',
    };

    console.log(`${method} ${endpoint}`);

    const response = await axios({
      method,
      url: `${API_BASE_URL}${endpoint}`,
      headers,
      data: req.body || undefined,
    });

    res.json(response.data);
  } catch (error) {
    const status = error.response?.status || 500;
    const statusText = error.response?.statusText || 'Internal Server Error';
    const errorData = error.response?.data;

    console.error(`Proxy Error: ${status} ${statusText}`);
    console.error('Request:', `${method} ${endpoint}`);

    // Log error details for debugging
    if (errorData) {
      if (typeof errorData === 'string') {
        console.error('Error Response (truncated):', errorData.substring(0, 500));
      } else {
        console.error('Error Details:', JSON.stringify(errorData, null, 2));
      }
    }

    // Return a clean error response
    let errorMessage = statusText;
    if (typeof errorData === 'object' && errorData.error) {
      errorMessage = errorData.error;
    } else if (typeof errorData === 'object' && errorData.message) {
      errorMessage = errorData.message;
    }

    res.status(status).json({
      error: errorMessage,
      status: status,
    });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Coinbase API Proxy running on http://localhost:${PORT}`);
  console.log(`✓ CORS enabled for all origins`);
  console.log(`✓ Proxying requests to ${API_BASE_URL}`);
});

