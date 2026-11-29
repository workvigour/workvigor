-- Seed: 8 news posts for workvigor-db (D1 `news` table).
-- Content source: brand source material (News1-5 + FR series), normalized to the
-- Workvigor brand, English-only (news is EN-canonical; the news-worker applies
-- per-locale chrome when rendering /{lang}/news).
--
-- Usage (apply migrations first, then seed):
--   npx wrangler d1 migrations apply workvigor-db --remote --config workers/news-worker/wrangler.toml
--   npx wrangler d1 execute workvigor-db --remote --config workers/news-worker/wrangler.toml --file scripts/seed-news.sql
--
-- Idempotent: re-running updates the seeded posts in place (ON CONFLICT(slug) DO UPDATE).
-- image is left NULL until the image pass assigns photos (news-worker renders NULL image gracefully).

INSERT INTO `news`
  (`id`, `slug`, `title`, `excerpt`, `body`, `image`, `category`, `tags`, `author`, `publish_date`, `update_date`, `draft`, `metadata_title`, `metadata_description`, `created_at`, `updated_at`)
VALUES
  (
    'seed-sustainability-meets-style',
    'sustainability-meets-style',
    'Sustainability Meets Style in Your Workwear',
    'Comfortable, fashionable and ethically conscious workwear: Workvigor blends Cotton made in Africa with durable polyester so your team looks professional while reducing its ecological footprint.',
    'Upgrade the look of your team with Workvigor, where sustainability meets style. We offer comfortable, fashionable and ethically conscious workwear that reflects the values of your company.

Our collection features stylish T-shirts, polo shirts, hoodies and sweatshirts designed for the modern workforce. Crafted with **Cotton made in Africa** blended with durable polyester, our garments ensure both comfort and longevity. Perfect for a wide range of industries, our T-shirts and polos provide a professional image with customizable options for branding. Our hoodies and sweatshirts offer warmth and style for cooler environments or outdoor work, pairing seamlessly with Workvigor vests.

## Sustainability Is Paramount

At Workvigor we use high-quality, sustainable materials to create long-lasting workwear, minimizing waste and supporting a circular economy. Our commitment is to have 90% of our workwear sustainable by 2026, and our new Cotton made in Africa line marks a significant step toward that goal.

## More Than Just Apparel

Choosing Workvigor means investing in more than clothing. You are making a conscious decision to reduce your ecological footprint and to support fair trade in cotton — a clear signal to your employees and customers that you care about both people and the planet.

Dress your team with purpose. Embrace sustainability without sacrificing style, and choose workwear that makes a difference.',
    NULL,
    'Sustainability',
    '["sustainability","cotton-made-in-africa","workwear"]',
    'Workvigor Team',
    1790586000000,
    NULL,
    0,
    'Sustainability Meets Style in Your Workwear',
    'Workvigor blends Cotton made in Africa with durable polyester for comfortable, fashionable and ethically conscious workwear.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-keep-hi-vis-yellow-workwear-bright',
    'keep-hi-vis-yellow-workwear-bright',
    'Keep Your Bright Yellow Workwear Shining: Laundry Tips',
    'Simple laundry habits keep warning-yellow workwear shining: mild detergent, cold water, similar colors, less friction — and never bleach or starch.',
    'High-visibility yellow workwear only protects when it stays bright. These simple laundry habits keep your warning garments shining wash after wash.

## Why Bright Fabric Fades

Natural fibers fade because washing roughens the fiber surface, while synthetic fibers retain color better. Quality dyeing also improves colorfastness — one more reason to invest in well-made garments from the start.

## Washing for Brightness

1. **Mild detergent, right dose.** Use a gentle, color-safe detergent and avoid overusing it.
2. **Cold water wash.** Wash in the coldest water setting to prevent fading.
3. **Wash with similar colors.** Avoid washing with dark colors to prevent dye bleeding.
4. **Minimize friction.** Wash with softer items, not rough fabrics like jeans.
5. **Turn garments inside out.** This protects the bright outer layer.
6. **Close fastenings.** Zip zippers and button buttons to prevent snagging.
7. **No bleach or starch.** Both will dull or strip the vibrant yellow color.

## Why It Matters

Bright yellow ensures safety through high visibility. Proper washing preserves this crucial feature and extends the life of your workwear, keeping you safe on the job, wash after wash.',
    NULL,
    'Care',
    '["high-visibility","care-guide","laundry"]',
    'Workvigor Team',
    1791190800000,
    NULL,
    0,
    'Keep Your Bright Yellow Workwear Shining: Laundry Tips',
    'Simple laundry habits keep warning-yellow workwear shining: mild detergent, cold water, similar colors, less friction — and never bleach or starch.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-workwear-designed-for-everyone',
    'workwear-designed-for-everyone',
    'Workwear Designed for Everyone, Without the Pitfalls',
    'True inclusivity goes beyond labeling garments as unisex. Workvigor designs workwear around thoughtful fit, practical functionality and durability for every body type and every job role.',
    'The move towards gender-neutral workwear reflects a positive shift towards inclusivity. At Workvigor we understand that true inclusivity goes beyond simply labeling garments as unisex. We recognize the pitfalls of a one-size-fits-nobody approach and are committed to workwear that genuinely works for everyone.

## Thoughtful Fit

We focus on garments that offer comfort and a good range of motion for a variety of body types, moving beyond a purely boxy or unflattering silhouette. While embracing neutrality, our designs consider the nuances of different physiques to ensure a comfortable and professional look for all.

## Practical Functionality

We analyze the specific demands of different job roles, ensuring pocket placement, sizing and overall garment design meet the practical needs of every wearer, regardless of traditional gender associations.

## Quality and Durability

Inclusive workwear should not compromise on quality. Workvigor garments are built to last, using durable materials and construction methods that withstand the rigors of the job.

## Style and Choice

While aiming for neutrality, we respect individual preference. We move beyond the limitations of basic unisex by focusing on thoughtful design for diverse individuals.

Workvigor is dedicated to a workwear experience where everyone feels well-equipped, comfortable and respected — options that truly cater to a diverse workforce and enhance both performance and a sense of belonging.',
    NULL,
    'Company',
    '["inclusivity","gender-neutral","fit"]',
    'Workvigor Team',
    1791795600000,
    NULL,
    0,
    'Workwear Designed for Everyone, Without the Pitfalls',
    'Workvigor designs gender-neutral workwear around thoughtful fit, practical functionality and durability for every body type and every job role.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-bridging-utility-and-design',
    'bridging-utility-and-design',
    'Bridging Utility and Design in Your Workwear',
    'Workwear is no longer just about getting the job done. Workvigor integrates contemporary design with rugged durability — ergonomic cuts, modern aesthetics and materials built to last.',
    'Workwear is no longer just about getting the job done; it is a statement. For too long, workwear prioritized function over form. But in a dynamic work environment, appearance matters. Workvigor integrates contemporary design principles with the rugged durability and practicality you demand — you should not have to choose between looking good and performing at your best.

## Where Design Enhances Utility

- **Ergonomic design for peak performance.** Comfort equals productivity, so our patterns are engineered to move with you.
- **Modern aesthetics for a professional edge.** We go beyond purely utilitarian styles with modern silhouettes, carefully selected color palettes and subtle design details.
- **Innovative materials, intelligent design.** Advances in textile technology let us select materials with superior durability and breathability, built into garments that meet the demands of your industry.
- **Built for longevity, designed for today.** Quality materials and construction ensure workwear that lasts, reducing waste and providing long-term value.
- **Inclusive styles for a diverse workforce.** Our range of styles and fits is designed to be inclusive and comfortable while maintaining a cohesive professional look.

## More Than Clothes

- Well-designed workwear projects a **strong brand image** and makes a positive impression on clients and partners.
- When your team feels good in their workwear, it boosts **morale** and pride in the work.
- Comfortable, well-fitting garments are more likely to be worn correctly, supporting **safety compliance**.
- Your workwear makes a **statement** about the values of your company: quality, professionalism and modern design sensibility.',
    NULL,
    'Design',
    '["design","ergonomics","durability"]',
    'Workvigor Team',
    1792400400000,
    NULL,
    0,
    'Bridging Utility and Design in Your Workwear',
    'Workvigor integrates contemporary design with rugged durability — ergonomic cuts, modern aesthetics and materials built to last.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-dressing-the-informal-workforce',
    'dressing-the-informal-workforce',
    'Dressing the Informal Workforce with Style and Purpose',
    'With most US employers favoring informal dress codes, Workvigor offers comfortable, professional workwear built for relaxed work environments — from elevated basics to versatile layers.',
    'With 79% of US employers preferring informal dress codes, Workvigor provides workwear perfectly suited to the modern workplace: comfortable, stylish and professional attire that embraces the shift towards relaxed work environments.

## Comfort First

Our collections prioritize soft, breathable fabrics and relaxed yet professional silhouettes, ensuring all-day comfort and freedom of movement. From elevated basics like tees and polos to versatile layering options like hoodies and sweatshirts, Workvigor offers adaptable pieces for varying levels of informality.

## Professional, Even When Casual

We understand the importance of maintaining a professional image, even in casual settings. Our garments are crafted with attention to detail and offer branding opportunities to showcase your company identity.

Workvigor empowers your team to feel comfortable, confident and productive in an evolving work landscape. Embrace the informal era with workwear that blends comfort, style and professionalism seamlessly.',
    NULL,
    'Company',
    '["dress-code","comfort","modern-workplace"]',
    'Workvigor Team',
    1793005200000,
    NULL,
    0,
    'Dressing the Informal Workforce with Style and Purpose',
    'Workvigor offers comfortable, professional workwear built for relaxed work environments — from elevated basics to versatile layers.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-understanding-flame-resistance',
    'understanding-flame-resistance',
    'Understanding Flame Resistance',
    'What makes a fabric flame resistant? A clear overview of how FR materials self-extinguish, the fibers behind them — aramid, modacrylic, treated cotton, PBI — and where FR clothing is used.',
    'Flame resistance is a crucial concept, especially in industries where workers are exposed to fire hazards or extreme heat. Here is an overview to help you understand it better.

## What Is Flame Resistance?

Flame resistance refers to the ability of a material to self-extinguish or resist ignition when exposed to flame or high heat. Flame-resistant (FR) materials are designed to prevent the spread of fire and protect individuals from burns and other fire-related injuries.

## Key Characteristics of FR Materials

- **Self-extinguishing:** FR materials are engineered to stop burning once the source of ignition is removed.
- **High heat tolerance:** They withstand high temperatures without melting, dripping or igniting.
- **Durability:** FR fabrics maintain their protective properties even after repeated laundering and use.

## How Flame-Resistant Materials Work

FR materials incorporate fibers with inherent flame-resistant properties, or fabrics are treated with flame-retardant chemicals. These treatments or inherent properties inhibit the ability of the material to catch fire and help it self-extinguish quickly.

## Types of Flame-Resistant Materials

- **Aramid fibers:** Examples include Nomex® and Kevlar®. These fibers are inherently flame-resistant and provide excellent protection.
- **Modacrylic fibers:** Inherently flame-resistant, often blended with other fibers to enhance FR properties.
- **Treated cotton:** Cotton fabrics treated with flame-retardant chemicals for improved flame resistance.
- **Polybenzimidazole (PBI) fibers:** High thermal and chemical resistance makes them ideal for extreme environments.

## Applications of FR Clothing

- **Oil and gas:** protects workers from fire and explosion hazards.
- **Electrical utilities:** guards against arc flash incidents.
- **Firefighting:** provides protection from extreme heat and flames.
- **Chemical industry:** shields workers from fire hazards caused by chemical reactions.
- **Industrial manufacturing:** used in welding, metalworking and other high-temperature environments.

## Benefits of FR Clothing

Enhanced safety through reduced burn risk, compliance with industry safety standards and regulations, breathable comfort for extended wear, and durable protection that survives repeated use and laundering.',
    NULL,
    'Safety',
    '["flame-resistant","fr-clothing","safety"]',
    'Workvigor Team',
    1794214800000,
    NULL,
    0,
    'Understanding Flame Resistance',
    'A clear overview of how FR materials self-extinguish, the fibers behind them and where FR clothing is used.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-fr-vs-arc-rated-workwear',
    'fr-vs-arc-rated-workwear',
    'Workwear FR or AR: What Is the Difference?',
    'All arc-rated clothing is flame-resistant, but not all FR clothing is arc-rated. Understand the difference between FR and AR workwear and choose the right protection for the hazard.',
    'Understanding the difference between flame-resistant (FR) and arc-rated (AR) workwear is important for ensuring you have the right protection for your specific needs.

## Flame-Resistant (FR) Workwear

- **Purpose:** FR clothing resists ignition and self-extinguishes once the source of ignition is removed. It protects against fire-related hazards such as flash fires, flames and embers.
- **Materials:** Common materials include aramid fibers (such as Nomex®), modacrylic blends and treated cotton.
- **Applications:** Oil and gas, chemical processing and industrial manufacturing where fire hazards are present.

## Arc-Rated (AR) Workwear

- **Purpose:** AR clothing is specifically designed to protect against electrical arc flash hazards, insulating against the intense heat and energy released during an arc flash.
- **Arc rating:** The arc rating measures the heat protection a fabric provides on exposure to an electric arc, expressed in calories per square centimeter (cal/cm²).
- **Materials:** All AR clothing is flame-resistant, but not all FR clothing is arc-rated. AR garments undergo additional testing to withstand arc flash exposure.
- **Applications:** Electrical utilities, electrical maintenance and any environment with a risk of arc flash incidents.

## The Key Difference

All AR clothing is FR, but not all FR clothing is AR. AR clothing has been tested for exposure to electric arcs, while FR clothing may not have undergone this specific testing.',
    NULL,
    'Safety',
    '["arc-rated","arc-flash","flame-resistant"]',
    'Workvigor Team',
    1794819600000,
    NULL,
    0,
    'Workwear FR or AR: What Is the Difference?',
    'All arc-rated clothing is flame-resistant, but not all FR clothing is arc-rated. Choose the right protection for the hazard.',
    1795939200000,
    1795939200000
  ),
  (
    'seed-how-to-inspect-fr-clothing',
    'how-to-inspect-fr-clothing',
    'How to Inspect FR Clothing for Wear and Tear',
    'Regular inspections keep FR clothing protective. A step-by-step guide: seams, closures, stains, elasticity, labels and more — plus when to repair or retire a garment.',
    'Regularly inspecting your flame-resistant (FR) clothing for wear and tear is essential to ensure it continues to provide adequate protection. Here is how to conduct a thorough inspection.

1. **Visual inspection.** Examine the clothing in a well-lit area. Look for holes, tears, fraying or thinning fabric.
2. **Seams and stitching.** Check all seams, stitching and hems for unraveling or weakening. The stitching should be intact and not coming loose.
3. **Patches and repairs.** Make sure any patches or repairs are securely attached and not compromising the integrity of the garment.
4. **Zippers, buttons and closures.** Test all zippers, buttons, snaps and other closures. Look for wear or damage that could affect their performance.
5. **Discoloration and stains.** Check for discoloration, stains or chemical spills that could indicate contamination. Stains may weaken the fabric and reduce its flame-resistant properties.
6. **Elastic and cuffs.** Examine elastic bands and cuffs for stretching, fraying or loss of elasticity.
7. **Labels and certifications.** Ensure labels and certifications are still legible and intact — this information verifies compliance with safety standards.
8. **Flexibility and comfort.** Gently stretch and flex the fabric. Stiff or brittle areas may indicate fabric degradation.
9. **Odor.** Smell the garment for unusual odors that could indicate contamination or chemical exposure.
10. **Manufacturer guidelines.** Follow any specific inspection procedures or criteria from the manufacturer, based on the fabric and construction of the garment.

If you find significant wear or damage during an inspection, repair or replace the FR clothing to maintain its protective qualities. Regular inspections help ensure your safety and extend the life of your protective gear.',
    NULL,
    'Safety',
    '["fr-clothing","inspection","maintenance"]',
    'Workvigor Team',
    1795424400000,
    NULL,
    0,
    'How to Inspect FR Clothing for Wear and Tear',
    'A step-by-step guide to inspecting FR clothing: seams, closures, stains, elasticity, labels and more.',
    1795939200000,
    1795939200000
  )
ON CONFLICT(`slug`) DO UPDATE SET
  `title` = excluded.title,
  `excerpt` = excluded.excerpt,
  `body` = excluded.body,
  `image` = excluded.image,
  `category` = excluded.category,
  `tags` = excluded.tags,
  `author` = excluded.author,
  `publish_date` = excluded.publish_date,
  `draft` = excluded.draft,
  `metadata_title` = excluded.metadata_title,
  `metadata_description` = excluded.metadata_description,
  `updated_at` = excluded.updated_at;
