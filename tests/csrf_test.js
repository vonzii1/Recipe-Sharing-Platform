import http from 'k6/http';
import { check } from 'k6';

export default function () {
  // 1. Get CSRF Token
  const tokenRes = http.get('http://localhost:5000/api/csrf-token');
  const csrfToken = tokenRes.json('csrfToken');
  const cookies = tokenRes.cookies;
  
  // 2. Test Valid CSRF Token
  let res = http.post(
    'http://localhost:5000/api/recipes',
    JSON.stringify({ title: 'Test Recipe' }),
    {
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': csrfToken,
      },
      cookies: cookies,
    }
  );
  
  check(res, {
    'Valid CSRF - Status 201': (r) => r.status === 201,
  });

  // 3. Test Missing CSRF Token
  res = http.post(
    'http://localhost:5000/api/recipes',
    JSON.stringify({ title: 'Hacked Recipe' }),
    {
      headers: {
        'Content-Type': 'application/json',
        // No CSRF token
      },
      cookies: cookies,
    }
  );
  
  check(res, {
    'Missing CSRF - Status 403': (r) => r.status === 403,
  });

  // 4. Test Invalid CSRF Token
  res = http.post(
    'http://localhost:5000/api/recipes',
    JSON.stringify({ title: 'Hacked Recipe' }),
    {
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': 'invalid_token_here',
      },
      cookies: cookies,
    }
  );
  
  check(res, {
    'Invalid CSRF - Status 403': (r) => r.status === 403,
  });
}
