const http = require('http');

const loginData = JSON.stringify({
  email: 'carlos@portaria.example',
  password: 'Operador@123',
  tenantId: '5c336b8a-ad06-428e-8f59-e8e4968084be',
});

const loginReq = http.request(
  {
    hostname: 'localhost',
    port: 3000,
    path: '/auth/operator/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': loginData.length,
    },
  },
  (res) => {
    let data = '';
    res.on('data', (chunk) => (data += chunk));
    res.on('end', () => {
      console.log('Login Response:', data);
      const parsed = JSON.parse(data);
      if (!parsed.token) return;
      const token = parsed.token;

      const occReq = http.request(
        {
          hostname: 'localhost',
          port: 3000,
          path: '/occurrences',
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        },
        (occRes) => {
          let occData = '';
          occRes.on('data', (chunk) => (occData += chunk));
          occRes.on('end', () => {
            console.log('Status Code:', occRes.statusCode);
            console.log('Response:', occData);
          });
        },
      );
      occReq.end();
    });
  },
);

loginReq.write(loginData);
loginReq.end();
