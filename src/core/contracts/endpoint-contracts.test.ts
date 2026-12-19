import { expect, test } from "vitest";
import { compare } from "./fixtures.ts";

const rows = (base: string, head: string) =>
  compare(base, head).map(({ kind, name, status, breaking, breakingReasons }) => [
    kind,
    name,
    status,
    breaking,
    ...breakingReasons,
  ]);

test("Server endpoint path changed: old is removed and breaking, new is added", () => {
  expect(
    rows("app.get('/api/cart', (c) => c.json([]));", "app.get('/api/basket', (c) => c.json([]));"),
  ).toEqual([
    ["server-endpoint", "GET /api/cart", "removed", true, "removed"],
    ["server-endpoint", "GET /api/basket", "added", false],
  ]);
});

test("server endpoints: methods, on(), template paths, handler identifiers; HTTP clients are not endpoints", () => {
  const names = compare(
    "",
    [
      "router.post(`/a`, handler);",
      "router.all('/b', mw, (req, res) => {});",
      "app.on('PATCH', '/c', function () {});",
      "axios.get('/d', () => {});",
      "api.get('/e', () => {});",
      "app.get('d', () => {});",
      "app.get(`/${x}`, () => {});",
      "app.get('/f');",
    ].join("\n"),
  ).map(({ name }) => name);
  expect(names).toEqual(["ALL /b", "PATCH /c", "POST /a"]);
});

test("an endpoint registered more than once is one contract spanning both", () => {
  const [change] = compare("", "app.get('/a', h);\n\napp.get('/a', h2);");
  expect(change).toMatchObject({ name: "GET /a", head: { startLine: 1, endLine: 3 } });
});

const api = (endpoints: string) =>
  `export const api = createApi({ endpoints: (builder) => ({ ${endpoints} }) });`;

test("RTK Query endpoint removed is breaking", () => {
  expect(
    rows(
      api(
        "getCart: builder.query({ query: () => '/cart' }), addItem: builder.mutation({ query: () => ({ url: '/cart', method: 'POST' }) })",
      ),
      api("addItem: builder.mutation({ query: () => ({ url: '/cart', method: 'POST' }) })"),
    ),
  ).toEqual([["client-endpoint", "getCart", "removed", true, "removed"]]);
});

test("RTK Query endpoint kind and path changes are breaking; dynamic paths are named so", () => {
  expect(
    compare(
      api("getCart: builder.query({ query: () => '/cart' })"),
      api("getCart: builder.mutation({ query: () => '/basket' })"),
    )[0],
  ).toMatchObject({
    before: "query /cart",
    after: "mutation /basket",
    breakingReasons: ["kind changed", "path changed"],
  });
  expect(compare("", api("find: builder.query({ query: (id) => `/items/${id}` })"))[0]?.after).toBe(
    "query dynamic",
  );
  expect(
    compare(
      "",
      "export const x = api.injectEndpoints({ endpoints: (b) => ({ one: b.query({ query: () => ({ url: `/one` }) }) }) });",
    )[0],
  ).toMatchObject({ name: "one", after: "query /one" });
});

test("React Router route added is not breaking", () => {
  expect(
    rows(
      "const router = createBrowserRouter([{ path: '/', element: null }]);",
      "const router = createBrowserRouter([{ path: '/', element: null }, { path: '/orders/:id', element: null }]);",
    ),
  ).toEqual([["ui-route", "/orders/:id", "added", false]]);
});

test("Nested React Router paths are joined", () => {
  const names = compare(
    "",
    [
      "const routes = [{ path: '/orders', children: [{ path: ':id' }, { index: true }, { path: '/abs' }, { children: [{ path: 'layout/' }] }, { path: '*' }] }];",
      "export const r = createMemoryRouter(routes);",
    ].join("\n"),
  )
    .filter(({ kind }) => kind === "ui-route")
    .map(({ name }) => name);
  expect(names).toEqual(["/abs", "/orders", "/orders/*", "/orders/:id", "/orders/layout"]);
});

const jsx = (inner: string) =>
  `export const R = () => (<Routes><Route path="/" element={<A />}>${inner}</Route></Routes>);`;

test("JSX routes nest, skip index and non-literal paths, and removal is breaking", () => {
  expect(
    rows(
      jsx('<Route path="orders"><Route path=":id" /><Route index /><Route path={x} /></Route>'),
      jsx(""),
    ),
  ).toEqual([
    ["ui-route", "/orders", "removed", true, "removed"],
    ["ui-route", "/orders/:id", "removed", true, "removed"],
  ]);
});

test("trailing slashes and repeated slashes are normalised, the root stays", () => {
  expect(
    compare("", "useRoutes([{ path: '/', children: [{ path: '/a//b/' }] }]);").map(
      ({ name }) => name,
    ),
  ).toEqual(["/", "/a/b"]);
});

test("HTTP client calls with a config or body are not endpoints; wrapped route arrays are read", () => {
  expect(
    compare("", "axios.get('/api', config);\nclient.post('/x', body);").map(({ name }) => name),
  ).toEqual([]);
  expect(
    compare("", "createBrowserRouter([{ path: '/a' }] as const);").map(({ name }) => name),
  ).toEqual(["/a"]);
});

test("a kind-only change of an RTK Query endpoint says only so", () => {
  expect(
    compare(
      api("getCart: builder.query({ query: () => '/cart' })"),
      api("getCart: builder.mutation({ query: () => '/cart' })"),
    )[0]?.breakingReasons,
  ).toEqual(["kind changed"]);
});

test("routes with spread props or an unresolvable path are skipped with their children", () => {
  const names = compare(
    "",
    "createBrowserRouter([{ path, children: [{ path: 'y' }] }, { ...base, children: [{ path: 'z' }] }, { path: dynamic(), children: [{ path: 'w' }] }, { path: '/ok' }]);\nexport const R = () => (<Route {...p}><Route path=\"c\" /></Route>);",
  )
    .filter(({ kind }) => kind === "ui-route")
    .map(({ name }) => name);
  expect(names).toEqual(["/ok"]);
});

test("a path held by a const in an enclosing scope is resolved, as a value, shorthand or JSX expression", () => {
  const names = compare(
    "",
    [
      "const base = '/shop';",
      "function make() {",
      "  const path = 'inner';",
      "  return createBrowserRouter([{ path: base, children: [{ path }] }]);",
      "}",
      "export const R = () => <Route path={base} />;",
    ].join("\n"),
  )
    .filter(({ kind }) => kind === "ui-route")
    .map(({ name }) => name);
  expect(names).toEqual(["/shop", "/shop/inner"]);
});

test("route arrays resolve through the nearest scope, including children held by a name", () => {
  const names = compare(
    "",
    [
      "const routes = [{ path: '/outer' }];",
      "function make() {",
      "  const kids = [{ path: 'k' }];",
      "  const routes = [{ path: '/inner', children: kids }];",
      "  return createBrowserRouter(routes);",
      "}",
    ].join("\n"),
  )
    .filter(({ kind }) => kind === "ui-route")
    .map(({ name }) => name);
  expect(names).toEqual(["/inner", "/inner/k"]);
});

test("only the endpoints of the returned object count", () => {
  expect(
    compare("", api("a: builder.query({ query: () => '/a' }), extra: { y: builder.mutation({}) }"))
      .filter(({ kind }) => kind === "client-endpoint")
      .map(({ name }) => name),
  ).toEqual(["a"]);
});
