# Non-lottery game gateway

This connector expects a compatible HTTPS gateway. Direct JILI and Spribe compatibility has not been verified. Existing sandbox keys remain separate.

1. Configure GAME_GATEWAY_URL in backend/.env with the trusted API base including any version prefix. Set GAME_LAUNCH_ORIGINS to exact comma-separated HTTPS origins, for example https://play.example.org. Use no paths or trailing slash in origins.
2. Keep PROVIDER_KEY_BASE64 private and stable across restarts and replicas. It is a base64-encoded 32-byte encryption key. Losing it requires re-entering provider credentials. Restart the backend after configuration.
3. In Admin → API integrations → Non-lottery game API enter the gateway key and use Save and test. Leave launches disabled while testing. The server sends a bearer token only to the configured API base and refuses redirects.
4. GET /games must return JSON such as {"games":[{"code":"aviator","id":"provider-42","title":"Aviator","enabled":true}]}. Match code to the local active game slug. Local categories and artwork stay in place. Catalogue entries are cached for 30 seconds. Lottery is excluded.
5. POST /launch receives {"gameId":"provider-42","playerId":"123","currency":"INR"} and must return {"url":"https://play.example.org/session/..."} for a short-lived, player-specific session. Launch requires a signed-in member, an active gateway and the existing real-money feature switch.
6. Test with a provider test account. Verify that disabling the gateway blocks new sessions. The optional deposit popup never launches a game or charges the user.

This connector does not implement provider balance transfers, bets, payouts, reversals or settlement callbacks. Keep launches disabled for cash play until the provider-specific wallet and settlement flows have been integrated and verified.
