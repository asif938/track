# Supabase সেটআপ

1. supabase.com-এ অ্যাকাউন্ট খুলে একটা নতুন প্রজেক্ট বানাও। region হিসেবে Singapore বা Mumbai নাও।
2. বাঁ দিকের **SQL Editor**-এ গিয়ে **New query** খোলো। তারপর `supabase/schema.sql` ফাইলের পুরো লেখাটা পেস্ট করে **Run** চাপো।
3. **Project Settings > API** (বা উপরের **Connect** বোতাম) থেকে **Project URL** আর **anon / publishable key** কপি করো।
   `service_role` বা `secret` key কখনো অ্যাপে দিও না।
4. `app` ফোল্ডারে `.env.example` ফাইলটার একটা কপি বানিয়ে নাম দাও `.env.local`। তারপর তাতে কপি করা দুটো মান বসাও।
5. ডেপ্লয় করার সময় হোস্টিং সাইটের (Vercel, Netlify, Cloudflare Pages) environment variables-এ একই দুটো মান দাও:
   `VITE_SUPABASE_URL` এবং `VITE_SUPABASE_ANON_KEY`।
6. **Authentication > URL Configuration**-এ **Site URL** হিসেবে ডেপ্লয় করা অ্যাপের ঠিকানা দাও। তাহলে নিশ্চিতকরণ ইমেইলের লিংক সঠিক জায়গায় নিয়ে যাবে।
7. অ্যাপে **Accounts > Cloud sync** থেকে **Create account** করো। ইমেইলের লিংকে ক্লিক করে নিশ্চিত করো, তারপর **Sign in** করো।
   শুধু তুমি একা অ্যাপটা ব্যবহার করবে, তাই নিজের অ্যাকাউন্ট খোলার পর চাইলে **Authentication > Sign In / Providers**-এ গিয়ে **Allow new users to sign up** বন্ধ করে দিতে পারো।
