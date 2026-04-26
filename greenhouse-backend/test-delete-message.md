# Test Delete Message API (outside the web app)

Use these steps with **curl** (or Postman) to test the delete-message API.  
Assume the backend is running at `http://localhost:5000`.

---

## 1. Get a token (login)

```bash
curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"YOUR_EMAIL\",\"password\":\"YOUR_PASSWORD\"}"
```

Replace `YOUR_EMAIL` and `YOUR_PASSWORD` with a real user.  
Copy the `token` value from the JSON response (e.g. `"token": "eyJhbGc..."`).

---

## 2. List messages (get a message_id)

```bash
curl -s http://localhost:5000/api/admin/messages \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Replace `YOUR_TOKEN` with the token from step 1.  
From the JSON array, copy one `message_id` (e.g. a UUID like `550e8400-e29b-41d4-a716-446655440000`).

---

## 3. Delete a message

```bash
curl -i -X DELETE "http://localhost:5000/api/admin/messages/MESSAGE_ID" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Replace:
- `MESSAGE_ID` with the id from step 2 (if it has special characters, the URL is already quoted).
- `YOUR_TOKEN` with the same token.

**Expected response:** HTTP status **204** and an empty body.  
If you get **401**, the token is missing or invalid.  
If you get **500**, check the backend terminal for the error.

---

## 4. Verify (list again)

```bash
curl -s http://localhost:5000/api/admin/messages \
  -H "Authorization: Bearer YOUR_TOKEN"
```

The deleted message should no longer appear in the list.
