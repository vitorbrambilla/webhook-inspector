import { faker } from "@faker-js/faker";
import { db } from ".";
import { webhooks } from "./schema/webhooks";

// Tipos de eventos do Stripe mais comuns
const stripeEvents = [
  "payment_intent.succeeded",
  "payment_intent.payment_failed",
  "payment_intent.created",
  "payment_intent.canceled",
  "charge.succeeded",
  "charge.failed",
  "charge.refunded",
  "customer.created",
  "customer.updated",
  "customer.deleted",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.trial_will_end",
  "invoice.created",
  "invoice.finalized",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.payment_action_required",
  "checkout.session.completed",
  "checkout.session.expired",
  "payment_method.attached",
  "payment_method.detached",
  "payout.created",
  "payout.paid",
  "payout.failed",
];

// IPs do Stripe (simulados)
const stripeIPs = [
  "3.18.12.63",
  "3.130.192.231",
  "13.235.14.237",
  "13.235.122.149",
  "18.211.135.69",
  "35.154.171.200",
  "52.15.183.38",
  "54.187.174.169",
  "54.187.205.235",
  "54.187.216.72",
];

// Headers típicos do Stripe
function generateStripeHeaders(eventType: string): Record<string, string> {
  return {
    "user-agent": "Stripe/1.0 (+https://stripe.com/docs/webhooks)",
    "content-type": "application/json",
    "stripe-signature": `t=${Date.now()},v1=${faker.string.alphanumeric(64)}`,
    "x-stripe-signature": faker.string.alphanumeric(64),
    accept: "*/*",
    "accept-encoding": "gzip, deflate",
    host: faker.internet.domainName(),
    "x-forwarded-for": faker.internet.ip(),
    "x-forwarded-proto": "https",
    "x-request-id": faker.string.uuid(),
  };
}

// Gerar corpo de webhook baseado no tipo de evento
function generateStripeWebhookBody(eventType: string): string {
  const baseEvent = {
    id: `evt_${faker.string.alphanumeric(24)}`,
    object: "event",
    api_version: "2023-10-16",
    created: faker.date.recent({ days: 30 }).getTime() / 1000,
    type: eventType,
    livemode: faker.datatype.boolean(),
    pending_webhooks: faker.number.int({ min: 0, max: 3 }),
    request: {
      id: `req_${faker.string.alphanumeric(14)}`,
      idempotency_key: faker.string.uuid(),
    },
  };

  let data = {};

  if (eventType.startsWith("payment_intent")) {
    data = {
      object: {
        id: `pi_${faker.string.alphanumeric(24)}`,
        object: "payment_intent",
        amount: faker.number.int({ min: 1000, max: 100000 }),
        currency: faker.helpers.arrayElement(["usd", "eur", "gbp", "brl"]),
        status: eventType.includes("succeeded")
          ? "succeeded"
          : eventType.includes("failed")
          ? "failed"
          : eventType.includes("canceled")
          ? "canceled"
          : "requires_payment_method",
        customer: `cus_${faker.string.alphanumeric(14)}`,
        description: faker.commerce.productDescription(),
        payment_method: `pm_${faker.string.alphanumeric(24)}`,
        created: faker.date.recent({ days: 30 }).getTime() / 1000,
        metadata: {
          order_id: faker.string.uuid(),
          customer_email: faker.internet.email(),
        },
      },
    };
  } else if (eventType.startsWith("charge")) {
    data = {
      object: {
        id: `ch_${faker.string.alphanumeric(24)}`,
        object: "charge",
        amount: faker.number.int({ min: 1000, max: 100000 }),
        currency: faker.helpers.arrayElement(["usd", "eur", "gbp", "brl"]),
        status: eventType.includes("succeeded") ? "succeeded" : "failed",
        customer: `cus_${faker.string.alphanumeric(14)}`,
        description: faker.commerce.productDescription(),
        paid: eventType.includes("succeeded"),
        refunded: eventType.includes("refunded"),
        receipt_email: faker.internet.email(),
        receipt_url: faker.internet.url(),
        created: faker.date.recent({ days: 30 }).getTime() / 1000,
      },
    };
  } else if (eventType.startsWith("customer.subscription")) {
    data = {
      object: {
        id: `sub_${faker.string.alphanumeric(14)}`,
        object: "subscription",
        customer: `cus_${faker.string.alphanumeric(14)}`,
        status: faker.helpers.arrayElement([
          "active",
          "trialing",
          "past_due",
          "canceled",
        ]),
        current_period_start: faker.date.recent({ days: 30 }).getTime() / 1000,
        current_period_end: faker.date.future({ years: 1 }).getTime() / 1000,
        plan: {
          id: `plan_${faker.string.alphanumeric(14)}`,
          amount: faker.number.int({ min: 999, max: 9999 }),
          currency: "usd",
          interval: faker.helpers.arrayElement(["month", "year"]),
          product: `prod_${faker.string.alphanumeric(14)}`,
        },
        items: {
          data: [
            {
              id: `si_${faker.string.alphanumeric(14)}`,
              price: {
                id: `price_${faker.string.alphanumeric(14)}`,
                product: `prod_${faker.string.alphanumeric(14)}`,
                unit_amount: faker.number.int({ min: 999, max: 9999 }),
                currency: "usd",
              },
            },
          ],
        },
        created: faker.date.recent({ days: 90 }).getTime() / 1000,
      },
    };
  } else if (eventType.startsWith("invoice")) {
    data = {
      object: {
        id: `in_${faker.string.alphanumeric(24)}`,
        object: "invoice",
        customer: `cus_${faker.string.alphanumeric(14)}`,
        subscription: `sub_${faker.string.alphanumeric(14)}`,
        amount_due: faker.number.int({ min: 1000, max: 50000 }),
        amount_paid: eventType.includes("paid")
          ? faker.number.int({ min: 1000, max: 50000 })
          : 0,
        amount_remaining: eventType.includes("paid")
          ? 0
          : faker.number.int({ min: 1000, max: 50000 }),
        currency: faker.helpers.arrayElement(["usd", "eur", "gbp", "brl"]),
        status: eventType.includes("paid")
          ? "paid"
          : eventType.includes("failed")
          ? "open"
          : faker.helpers.arrayElement(["draft", "open", "void"]),
        hosted_invoice_url: faker.internet.url(),
        invoice_pdf: faker.internet.url(),
        number: `INV-${faker.string.numeric(5)}`,
        created: faker.date.recent({ days: 30 }).getTime() / 1000,
        due_date: faker.date.future({ years: 1 }).getTime() / 1000,
      },
    };
  } else if (
    eventType.startsWith("customer.") &&
    !eventType.includes("subscription")
  ) {
    data = {
      object: {
        id: `cus_${faker.string.alphanumeric(14)}`,
        object: "customer",
        email: faker.internet.email(),
        name: faker.person.fullName(),
        phone: faker.phone.number(),
        address: {
          city: faker.location.city(),
          country: faker.location.countryCode(),
          line1: faker.location.streetAddress(),
          postal_code: faker.location.zipCode(),
          state: faker.location.state(),
        },
        created: faker.date.past({ years: 2 }).getTime() / 1000,
        metadata: {
          user_id: faker.string.uuid(),
        },
      },
    };
  } else if (eventType.startsWith("checkout.session")) {
    data = {
      object: {
        id: `cs_${faker.string.alphanumeric(60)}`,
        object: "checkout.session",
        customer: `cus_${faker.string.alphanumeric(14)}`,
        payment_status: eventType.includes("completed") ? "paid" : "unpaid",
        status: eventType.includes("completed") ? "complete" : "expired",
        amount_total: faker.number.int({ min: 1000, max: 100000 }),
        currency: faker.helpers.arrayElement(["usd", "eur", "gbp", "brl"]),
        customer_email: faker.internet.email(),
        mode: faker.helpers.arrayElement(["payment", "subscription"]),
        success_url: faker.internet.url(),
        cancel_url: faker.internet.url(),
        created: faker.date.recent({ days: 30 }).getTime() / 1000,
      },
    };
  } else if (eventType.startsWith("payment_method")) {
    data = {
      object: {
        id: `pm_${faker.string.alphanumeric(24)}`,
        object: "payment_method",
        type: faker.helpers.arrayElement([
          "card",
          "bank_account",
          "sepa_debit",
        ]),
        card: {
          brand: faker.helpers.arrayElement([
            "visa",
            "mastercard",
            "amex",
            "discover",
          ]),
          last4: faker.string.numeric(4),
          exp_month: faker.number.int({ min: 1, max: 12 }),
          exp_year: faker.number.int({ min: 2025, max: 2030 }),
          country: faker.location.countryCode(),
        },
        customer: `cus_${faker.string.alphanumeric(14)}`,
        created: faker.date.recent({ days: 30 }).getTime() / 1000,
      },
    };
  } else if (eventType.startsWith("payout")) {
    data = {
      object: {
        id: `po_${faker.string.alphanumeric(24)}`,
        object: "payout",
        amount: faker.number.int({ min: 10000, max: 500000 }),
        currency: faker.helpers.arrayElement(["usd", "eur", "gbp", "brl"]),
        status: eventType.includes("paid")
          ? "paid"
          : eventType.includes("failed")
          ? "failed"
          : "pending",
        arrival_date: faker.date.future({ years: 1 }).getTime() / 1000,
        created: faker.date.recent({ days: 7 }).getTime() / 1000,
        description: "STRIPE PAYOUT",
        destination: `ba_${faker.string.alphanumeric(24)}`,
        method: "standard",
        type: "bank_account",
      },
    };
  }

  return JSON.stringify(
    {
      ...baseEvent,
      data,
    },
    null,
    2
  );
}

async function seed() {
  console.log("🌱 Starting seed...");

  // Limpar tabela antes de popular
  await db.delete(webhooks);
  console.log("🗑️  Cleared existing webhooks");

  const webhooksToInsert = [];

  // Gerar 65 webhooks com diversos eventos do Stripe
  for (let i = 0; i < 65; i++) {
    const eventType = faker.helpers.arrayElement(stripeEvents);
    const body = generateStripeWebhookBody(eventType);
    const headers = generateStripeHeaders(eventType);
    const contentLength = Buffer.byteLength(body, "utf8");

    webhooksToInsert.push({
      method: "POST",
      pathname: "/webhooks/stripe",
      ip: faker.helpers.arrayElement(stripeIPs),
      statusCode: faker.helpers.weightedArrayElement([
        { value: 200, weight: 85 },
        { value: 400, weight: 5 },
        { value: 500, weight: 5 },
        { value: 401, weight: 3 },
        { value: 422, weight: 2 },
      ]),
      contentType: "application/json",
      contentLength,
      queryParams: faker.datatype.boolean({ probability: 0.2 })
        ? { api_version: "2023-10-16", test: "true" }
        : null,
      headers,
      body,
      createdAt: faker.date.recent({ days: 30 }),
    });
  }

  // Ordenar por data de criação (mais antigos primeiro)
  webhooksToInsert.sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  );

  // Inserir todos os webhooks
  await db.insert(webhooks).values(webhooksToInsert);

  console.log(
    `✅ Successfully inserted ${webhooksToInsert.length} webhook records`
  );
  console.log("\n📊 Event distribution:");

  const eventCounts = webhooksToInsert.reduce((acc, webhook) => {
    const body = JSON.parse(webhook.body || "{}");
    const eventType = body.type || "unknown";
    acc[eventType] = (acc[eventType] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  Object.entries(eventCounts)
    .sort((a, b) => b[1] - a[1])
    .forEach(([event, count]) => {
      console.log(`  ${event}: ${count}`);
    });

  console.log("\n🎉 Seed completed successfully!");
  process.exit(0);
}

seed().catch((error) => {
  console.error("❌ Seed failed:", error);
  process.exit(1);
});
