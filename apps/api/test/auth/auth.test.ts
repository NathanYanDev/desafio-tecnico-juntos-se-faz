import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clearDatabase, createTestApp, prisma } from "../helpers/test-app.js";

const app = createTestApp({ requestsPerMinute: 1000 });
const credentials = { email: "ana@example.com", password: "senha-da-ana" };

beforeEach(clearDatabase);
afterAll(() => prisma.$disconnect());

const register = (body: object = credentials) => request(app).post("/auth/register").send(body);
const login = (body: object = credentials) => request(app).post("/auth/login").send(body);
const getMe = (cookie: string) => request(app).get("/auth/me").set("Cookie", cookie);

/** Lê o header Set-Cookie completo, com os atributos. */
const getSetCookie = (response: request.Response) => response.get("Set-Cookie")?.[0] ?? "";
/** Só o `nome=valor`, como o navegador devolveria. */
const getCookie = (response: request.Response) => getSetCookie(response).split(";")[0]!;

describe("POST /auth/register", () => {
  it("cria o usuário e abre a sessão, sem devolver a senha nem o hash", async () => {
    const response = await register();

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: expect.any(String), email: credentials.email });
    await getMe(getCookie(response)).expect(200, response.body);
  });

  it("grava só o hash da senha e do token", async () => {
    const response = await register();

    const user = await prisma.user.findFirstOrThrow({ include: { sessions: true } });
    const token = getCookie(response).split("=")[1]!;
    expect(user.passwordHash).not.toContain(credentials.password);
    expect(user.sessions).toHaveLength(1);
    expect(user.sessions[0]!.tokenHash).not.toBe(token);
  });

  it("responde 409 para e-mail já cadastrado, mesmo com maiúsculas e espaços", async () => {
    await register();

    const response = await register({ ...credentials, email: " Ana@Example.com " });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("email_already_registered");
  });

  it("aceita só um de dois cadastros simultâneos com o mesmo e-mail", async () => {
    const responses = await Promise.all([register(), register()]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it.each([
    ["email", { ...credentials, email: "ana" }],
    ["email", { password: credentials.password }],
    ["password", { ...credentials, password: "1234567" }],
    ["password", { ...credentials, password: "a".repeat(129) }],
  ])("responde 422 citando o campo %s", async (field, body) => {
    const response = await register(body);

    expect(response.status).toBe(422);
    expect(response.body.error).toEqual({
      code: "validation_error",
      message: expect.any(String),
      details: [{ field, message: expect.any(String) }],
    });
    await expect(prisma.user.count()).resolves.toBe(0);
  });

  it("cita todos os campos quando não há corpo", async () => {
    const response = await request(app).post("/auth/register");

    expect(response.status).toBe(422);
    expect(response.body.error.details).toEqual([
      { field: "email", message: "Informe o e-mail" },
      { field: "password", message: "Informe a senha" },
    ]);
  });
});

describe("POST /auth/login", () => {
  it("abre uma sessão", async () => {
    const { body: user } = await register();

    const response = await login();

    expect(response.status).toBe(200);
    expect(response.body).toEqual(user);
    await getMe(getCookie(response)).expect(200, user);
  });

  it("dá a mesma resposta para senha errada e e-mail desconhecido", async () => {
    await register();

    const wrongPassword = await login({ ...credentials, password: "senha-errada" });
    const unknownEmail = await login({ ...credentials, email: "bia@example.com" });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe("invalid_credentials");
    expect(wrongPassword.headers).not.toHaveProperty("set-cookie");
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });
});

describe("cookie de sessão", () => {
  it("é httpOnly, SameSite=Lax e dura 7 dias", async () => {
    const cookie = getSetCookie(await register());

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=604800");
    // O site de teste usa HTTP. Com Secure, o navegador não guardaria o cookie.
    expect(cookie).not.toContain("Secure");
  });

  it("é Secure quando o site usa HTTPS", async () => {
    const httpsApp = createTestApp({ webOrigin: "https://loja.example" });

    const response = await request(httpsApp).post("/auth/register").send(credentials);

    expect(getSetCookie(response)).toContain("Secure");
  });
});

describe("GET /auth/me", () => {
  it("responde 401 sem cookie", async () => {
    const response = await request(app).get("/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("unauthenticated");
  });

  it.each(["session=token-inventado", 'session=j:{"a":1}'])("responde 401 para %s", async (cookie) => {
    await getMe(cookie).expect(401);
  });

  it("responde 401 para sessão expirada", async () => {
    const cookie = getCookie(await register());
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

    await getMe(cookie).expect(401);
  });
});

describe("POST /auth/logout", () => {
  it("encerra só a sessão atual e apaga o cookie", async () => {
    const current = getCookie(await register());
    const other = getCookie(await login());

    const response = await request(app).post("/auth/logout").set("Cookie", current);

    expect(response.status).toBe(204);
    expect(getSetCookie(response)).toMatch(/^session=;.*Expires=Thu, 01 Jan 1970/);
    await getMe(current).expect(401);
    await getMe(other).expect(200);
  });

  it("responde 204 mesmo sem sessão", async () => {
    await request(app).post("/auth/logout").expect(204);
  });
});
