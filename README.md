# My portfolio

ব্যক্তিগত পোর্টফোলিও সাইট ও পার্সোনাল এজেন্ট।

সব তথ্য `content/profile.json` থেকে আসে। খালি মান বা `TODO:` দিয়ে শুরু হওয়া মান সাইটে দেখা যায় না।

- প্রজেক্টের ছবি: ছবি `content/photos/` ফোল্ডারে রাখুন, আর প্রজেক্টের `photos` তালিকায় যোগ করুন।
  - একটি ছবি: `{ "src": "content/photos/kafd-1.webp", "caption": "Fire gate valves" }`
  - আগে ও পরে: `{ "before": "content/photos/kafd-before.webp", "after": "content/photos/kafd-after.webp", "caption": "Valve room" }`
- ম্যাপ: প্রজেক্টের `"map": [দ্রাঘিমাংশ, অক্ষাংশ]` থেকে পিন বসে। `map` না থাকলে ম্যাপ আগের জায়গায় থাকে। ম্যাপের সীমারেখা `map.js`-এ (Natural Earth, পাবলিক ডোমেইন)।
- উপরের বড় ছবি: `workPhoto`। যোগাযোগ অংশের ছবি: `contactPhoto`।
- সার্টিফিকেট বা লাইসেন্সের ছবি: `licenses` বা `education`-এর এন্ট্রিতে `"image": "content/photos/licence.webp"` যোগ করুন। লাইসেন্স হবে `{ "name": "…", "image": "…" }`। আইডি নম্বর আগে ঢেকে নিন।
- রিপোজিটরিটি পাবলিক। বাসার ঠিকানা, পাসওয়ার্ড বা আসল CV এখানে রাখবেন না।
- Google-এর জন্য: সাইট প্রকাশের সময় `.github/prerender` সব তথ্য পেজের ভেতরে লিখে দেয়। পেজের শিরোনাম ও বর্ণনা `index.html`-এ আছে; নাম বা পেশা বদলালে সেখানেও বদলান।
