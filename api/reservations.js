const ALLOWED_VISIT_TIMES = new Set([
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
]);

const DUPLICATE_RESERVATION_MESSAGE = "이미 방문예약 접수된 고객입니다.";

const normalizePhone = (phone) => String(phone || "").replace(/\D/g, "");

const normalizeBoolean = (value) => value === true || value === "true" || value === "on" || value === "1";

const readJsonBody = (body) => {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
};

const validateReservationPayload = (payload) => {
  const normalizedPhone = normalizePhone(payload.phone);
  const value = {
    name: String(payload.name || "").trim(),
    phone: normalizedPhone,
    type: String(payload.type || "").trim(),
    visitDate: String(payload.visitDate || "").trim(),
    visitTime: String(payload.visitTime || "").trim(),
    privacyAgreed: normalizeBoolean(payload.privacy ?? payload.privacyAgreed),
  };
  const errors = [];

  if (!value.name) errors.push("이름을 입력해 주세요.");
  if (normalizedPhone.length < 9 || normalizedPhone.length > 11) errors.push("연락처를 다시 확인해 주세요.");
  if (!value.type) errors.push("관심 타입을 선택해 주세요.");
  if (!value.visitDate) errors.push("방문일을 선택해 주세요.");
  if (!ALLOWED_VISIT_TIMES.has(value.visitTime)) errors.push("방문시간은 10:00부터 19:00까지 선택해 주세요.");
  if (!value.privacyAgreed) errors.push("개인정보 수집 및 상담 연락에 동의해 주세요.");

  return { value, errors };
};

const createSupabaseClient = (env = process.env) => {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    const error = new Error("Supabase environment variables are not configured.");
    error.statusCode = 503;
    throw error;
  }

  const { createClient } = require("@supabase/supabase-js");
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
};

const isSmsEnabled = (env) =>
  env.SOLAPI_ENABLED === "true" && Boolean(env.SOLAPI_API_KEY && env.SOLAPI_API_SECRET && env.SOLAPI_FROM);

const buildCustomerMessage = (reservation) =>
  `[StarSelah49] ${reservation.name}님, 홍보관 방문예약이 접수되었습니다. 방문일시: ${reservation.visit_date} ${reservation.visit_time}`;

const buildAdminMessage = (reservation) =>
  `[StarSelah49 예약] ${reservation.name} / ${reservation.phone} / ${reservation.interest_type} / ${reservation.visit_date} ${reservation.visit_time}`;

const sendReservationSms = async (reservation, env = process.env) => {
  if (!isSmsEnabled(env)) {
    return { status: "skipped", error: null, messageId: null };
  }

  const adminTo = normalizePhone(env.SOLAPI_ADMIN_TO || "01079397089");
  const { SolapiMessageService } = require("solapi");
  const messageService = new SolapiMessageService(env.SOLAPI_API_KEY, env.SOLAPI_API_SECRET);
  const result = await messageService.send(
    [
      {
        to: reservation.normalized_phone,
        from: normalizePhone(env.SOLAPI_FROM),
        text: buildCustomerMessage(reservation),
      },
      {
        to: adminTo,
        from: normalizePhone(env.SOLAPI_FROM),
        text: buildAdminMessage(reservation),
      },
    ],
    { allowDuplicates: true }
  );

  const messageId =
    result?.groupInfo?.groupId ||
    result?.groupId ||
    result?.messageId ||
    (Array.isArray(result) ? result.map((item) => item.messageId).filter(Boolean).join(",") : null);

  return { status: "sent", error: null, messageId: messageId || null };
};

const sendJson = (res, statusCode, payload) => {
  res.status(statusCode);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.json(payload);
};

const getAuthPin = (req) => {
  const headers = req.headers || {};
  const headerPin = headers["x-admin-pin"] || headers["X-Admin-Pin"];
  const auth = headers.authorization || headers.Authorization || "";
  return headerPin || auth.replace(/^Bearer\s+/i, "");
};

const requireAdmin = (req, env) => {
  if (!env.ADMIN_PIN) return { ok: false, statusCode: 503, message: "관리자 인증값이 설정되지 않았습니다." };
  if (getAuthPin(req) !== env.ADMIN_PIN) return { ok: false, statusCode: 401, message: "관리자 인증이 필요합니다." };
  return { ok: true };
};

const insertReservation = async (supabase, record) => {
  const insertQuery = supabase.from("reservations").insert([record]);
  if (insertQuery && typeof insertQuery.select === "function") {
    const selected = insertQuery.select("*");
    if (selected && typeof selected.single === "function") return selected.single();
    return selected;
  }
  return insertQuery;
};

const updateSmsStatus = async (supabase, id, smsResult) => {
  if (!id || smsResult.status === "skipped") return;
  await supabase
    .from("reservations")
    .update({
      sms_status: smsResult.status,
      sms_message_id: smsResult.messageId,
      sms_error: smsResult.error,
      sms_sent_at: smsResult.status === "sent" ? new Date().toISOString() : null,
    })
    .eq("id", id);
};

const handlePost = async (req, res, deps) => {
  const payload = readJsonBody(req.body);
  const { value, errors } = validateReservationPayload(payload);
  if (errors.length) return sendJson(res, 400, { ok: false, errors });

  const env = deps.env || process.env;
  const supabase = deps.createSupabaseClient(env);
  const now = new Date().toISOString();
  const smsInitiallyEnabled = isSmsEnabled(env);
  const record = {
    name: value.name,
    phone: value.phone,
    normalized_phone: value.phone,
    interest_type: value.type,
    visit_date: value.visitDate,
    visit_time: value.visitTime,
    privacy_agreed: value.privacyAgreed,
    source: "landing-page",
    status: "접수",
    sms_status: smsInitiallyEnabled ? "pending" : "skipped",
    sms_message_id: null,
    sms_error: null,
    sms_sent_at: null,
    created_at: now,
  };

  const { data, error } = await insertReservation(supabase, record);
  if (error?.code === "23505") {
    return sendJson(res, 409, { ok: false, message: DUPLICATE_RESERVATION_MESSAGE });
  }
  if (error) {
    return sendJson(res, 500, { ok: false, message: "예약 저장 중 오류가 발생했습니다." });
  }

  const savedReservation = Array.isArray(data) ? data[0] : data || record;
  let smsResult = { status: record.sms_status, error: null, messageId: null };
  try {
    smsResult = await deps.sendReservationSms(savedReservation, env);
  } catch (smsError) {
    smsResult = { status: "failed", error: smsError.message || "SMS 발송 실패", messageId: null };
  }
  await updateSmsStatus(supabase, savedReservation.id, smsResult);

  return sendJson(res, 201, {
    ok: true,
    reservation: {
      id: savedReservation.id,
      name: savedReservation.name,
      visitDate: savedReservation.visit_date,
      visitTime: savedReservation.visit_time,
      smsStatus: smsResult.status,
    },
  });
};

const handleGet = async (req, res, deps) => {
  const env = deps.env || process.env;
  const auth = requireAdmin(req, env);
  if (!auth.ok) return sendJson(res, auth.statusCode, { ok: false, message: auth.message });

  const supabase = deps.createSupabaseClient(env);
  const { data, error } = await supabase.from("reservations").select("*").order("created_at", { ascending: false });
  if (error) return sendJson(res, 500, { ok: false, message: "예약 목록을 불러오지 못했습니다." });
  return sendJson(res, 200, { ok: true, reservations: data || [] });
};

const handleDelete = async (req, res, deps) => {
  const env = deps.env || process.env;
  const auth = requireAdmin(req, env);
  if (!auth.ok) return sendJson(res, auth.statusCode, { ok: false, message: auth.message });

  const payload = readJsonBody(req.body);
  const supabase = deps.createSupabaseClient(env);
  let query = supabase.from("reservations").delete();
  if (payload.all === true) {
    query = query.neq("id", "00000000-0000-0000-0000-000000000000");
  } else {
    const ids = Array.isArray(payload.ids) ? payload.ids.filter(Boolean) : [];
    if (!ids.length) return sendJson(res, 400, { ok: false, message: "삭제할 예약을 선택해 주세요." });
    query = query.in("id", ids);
  }

  const { error } = await query;
  if (error) return sendJson(res, 500, { ok: false, message: "예약 삭제 중 오류가 발생했습니다." });
  return sendJson(res, 200, { ok: true });
};

const createReservationsHandler = (deps = {}) => {
  const resolvedDeps = {
    createSupabaseClient,
    sendReservationSms,
    env: process.env,
    ...deps,
  };

  return async (req, res) => {
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Pin, Authorization");

    if (req.method === "OPTIONS") {
      res.status(204);
      return res.end();
    }

    try {
      if (req.method === "POST") return await handlePost(req, res, resolvedDeps);
      if (req.method === "GET") return await handleGet(req, res, resolvedDeps);
      if (req.method === "DELETE") return await handleDelete(req, res, resolvedDeps);
      return sendJson(res, 405, { ok: false, message: "지원하지 않는 요청입니다." });
    } catch (error) {
      return sendJson(res, error.statusCode || 500, {
        ok: false,
        message: error.statusCode === 503 ? error.message : "예약 처리 중 오류가 발생했습니다.",
      });
    }
  };
};

module.exports = createReservationsHandler();
module.exports.createReservationsHandler = createReservationsHandler;
module.exports.validateReservationPayload = validateReservationPayload;
module.exports.normalizePhone = normalizePhone;
