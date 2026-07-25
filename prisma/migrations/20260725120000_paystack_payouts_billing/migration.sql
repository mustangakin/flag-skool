-- Phase C: payouts (subaccount), billing (subscription card), split fee.

-- Community: owner payout subaccount + subscription cancel token.
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "subscription_token" TEXT;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "paystack_subaccount_code" TEXT;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "payout_bank_code" TEXT;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "payout_account_number" TEXT;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "payout_account_name" TEXT;
ALTER TABLE "communities" ADD COLUMN IF NOT EXISTS "payout_business_name" TEXT;

-- Profile: reusable Paystack customer + card authorization for platform billing.
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "paystack_customer_code" TEXT;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "paystack_authorization_code" TEXT;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "card_last4" TEXT;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "card_brand" TEXT;

-- Payment: split fee retained by the platform on paid membership joins.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "platform_fee_kobo" INTEGER;
