# 09 validation

## Round 1

Pass: server endpoint, client endpoint and route rules, breaking rules, and the five scenarios (Server endpoint path changed, RTK Query endpoint removed, RTK Query endpoint kind changed, React Router route added, Nested React Router paths are joined).

Fail, fixed: a route array passed directly with a wrapper (`as const`). Added the HTTP-client and kind-only tests the risk table names. Unverified: behaviour on real Hono, Express, RTK and React Router code bases.
