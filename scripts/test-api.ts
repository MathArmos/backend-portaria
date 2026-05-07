import 'dotenv/config';

async function test() {
  // 1. Login
  const loginRes = await fetch('http://localhost:3333/auth/operator/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'carlos@portaria.example', password: 'Operador@123' })
  });
  
  if (!loginRes.ok) {
    console.error('Login failed:', await loginRes.text());
    return;
  }
  
  const { token } = await loginRes.json();
  console.log('Got token:', token.substring(0, 20) + '...');

  // 2. Fetch occurrences
  const occRes = await fetch('http://localhost:3333/occurrences', {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` }
  });

  if (!occRes.ok) {
    console.error('Fetch failed:', await occRes.text());
    return;
  }

  const data = await occRes.json();
  console.log(`Fetched ${data.length} occurrences:`);
  console.log(JSON.stringify(data, null, 2));
}

test().catch(console.error);
