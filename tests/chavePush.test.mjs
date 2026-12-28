import { test } from "node:test";
import assert from "node:assert/strict";
import webpush from "web-push";
import { mesmaChave, urlBase64ToUint8Array } from "../lib/chavePush.js";
import { VAPID_PUBLICA } from "../lib/vapidPublica.js";
import { prepararPush } from "../lib/vapidServidor.js";

const com = (publica) => ({ options: { applicationServerKey: urlBase64ToUint8Array(publica).buffer } });

test("a chave pública é um ponto P-256 completo", () => {
  const b = urlBase64ToUint8Array(VAPID_PUBLICA);
  assert.equal(b.length, 65);
  assert.equal(b[0], 4);
});

test("subscrição com a chave atual fica; com a antiga é para trocar", () => {
  assert.equal(mesmaChave(com(VAPID_PUBLICA), VAPID_PUBLICA), true);
  assert.equal(mesmaChave(com(webpush.generateVAPIDKeys().publicKey), VAPID_PUBLICA), false);
  assert.equal(mesmaChave(null, VAPID_PUBLICA), false);
});

test("browser que não diz a chave: não troca a cada visita", () => {
  assert.equal(mesmaChave({ options: {} }, VAPID_PUBLICA), true);
});

test("sem chave privada no cofre, o envio falha à vista", async () => {
  await assert.rejects(prepararPush({ rpc: async () => ({ data: null, error: null }) }), /indisponível/);
  const { privateKey } = webpush.generateVAPIDKeys();
  assert.equal(await prepararPush({ rpc: async () => ({ data: privateKey, error: null }) }), webpush);
});
