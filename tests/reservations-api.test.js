const assert = require("node:assert/strict");

const {
  createReservationsHandler,
  validateReservationPayload,
  normalizePhone,
} = require("../api/reservations");

const createMockResponse = () => {
  const response = {
    statusCode: 200,
    headers: {},
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end(payload) {
      this.body = payload;
      return this;
    },
  };
  return response;
};

const invoke = async (handler, req) => {
  const res = createMockResponse();
  await handler(req, res);
  return res;
};

(async () => {
  assert.equal(normalizePhone("010-7939-7089"), "01079397089", "phone numbers should be normalized to digits");

  assert.deepEqual(
    validateReservationPayload({
      name: "",
      phone: "123",
      type: "118B",
      visitDate: "2026-06-09",
      visitTime: "20:00",
      privacy: true,
    }).errors,
    ["이름을 입력해 주세요.", "연락처를 다시 확인해 주세요.", "방문시간은 10:00부터 19:00까지 선택해 주세요."],
    "invalid reservation payload should report required field, phone, and allowed time errors"
  );

  const inserts = [];
  const updates = [];
  const handler = createReservationsHandler({
    createSupabaseClient: () => ({
      from: () => ({
        insert: async (rows) => {
          inserts.push(rows[0]);
          return { data: [{ ...rows[0], id: "reservation-1" }], error: null };
        },
        update: (values) => ({
          eq: async () => {
            updates.push(values);
            return { error: null };
          },
        }),
      }),
    }),
    sendReservationSms: async () => ({ status: "skipped" }),
    env: {
      SOLAPI_ENABLED: "false",
    },
  });

  const res = await invoke(handler, {
    method: "POST",
    body: {
      name: "홍길동",
      phone: "010-7939-7089",
      type: "119A",
      visitDate: "2026-06-09",
      visitTime: "10:00",
      privacy: true,
    },
  });

  assert.equal(res.statusCode, 201, "valid POST should create a reservation");
  assert.equal(res.body.ok, true, "valid POST should return ok");
  assert.equal(inserts[0].normalized_phone, "01079397089", "POST should store normalized phone for duplicate checks");
  assert.equal(inserts[0].sms_status, "skipped", "SOLAPI disabled should mark SMS as skipped");
  assert.equal(updates.length, 0, "SMS skipped should not require a follow-up status update");

  const duplicateHandler = createReservationsHandler({
    createSupabaseClient: () => ({
      from: () => ({
        insert: async () => ({
          data: null,
          error: { code: "23505", message: "duplicate key value violates unique constraint" },
        }),
      }),
    }),
    sendReservationSms: async () => ({ status: "skipped" }),
    env: {},
  });

  const duplicateRes = await invoke(duplicateHandler, {
    method: "POST",
    body: {
      name: "홍길동",
      phone: "01079397089",
      type: "119A",
      visitDate: "2026-06-09",
      visitTime: "10:00",
      privacy: true,
    },
  });

  assert.equal(duplicateRes.statusCode, 409, "duplicate normalized phone should return a conflict");
  assert.match(duplicateRes.body.message, /이미 방문예약/, "duplicate conflict should keep the existing duplicate UX");

  const adminHandler = createReservationsHandler({
    createSupabaseClient: () => ({
      from: () => ({
        select: () => ({
          order: async () => ({ data: [], error: null }),
        }),
      }),
    }),
    env: {
      ADMIN_PIN: "2468",
    },
  });

  const adminRes = await invoke(adminHandler, {
    method: "GET",
    headers: {},
  });

  assert.equal(adminRes.statusCode, 401, "admin GET should require ADMIN_PIN authentication");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
