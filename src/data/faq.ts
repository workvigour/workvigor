export interface FaqRecord {
  id: string;
  question: string;
  answer: string;
  category: 'product' | 'shipping' | 'maintenance' | 'general' | 'ordering' | 'warranty';
  relatedProducts: string[];
  relatedGuides: string[];
}

export const faqs: FaqRecord[] = [
  {
    id: 'who-is-workvigor',
    question: 'Who is Workvigor?',
    answer:
      'Workvigor is the workwear brand of VATRAD GROUP CO., LTD, a manufacturer founded in 2003. We operate from Montclair, California and sell a catalog of 100+ workwear styles across seven categories: men’s and women’s workwear, high-visibility, flame resistant (FR), medical wear, chefwear and accessories.',
    category: 'general',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'what-do-you-sell',
    question: 'What kinds of workwear does Workvigor sell?',
    answer:
      'Our catalog covers work pants, work shirts, coveralls and outerwear for men and women, high-visibility and flame-resistant (FR) safety styles, scrubs and medical wear, chef coats and kitchen wear, plus accessories such as caps and gloves. Browse the full catalog on our Products page.',
    category: 'general',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'hi-vis-vs-fr',
    question: 'What is the difference between high-visibility and flame-resistant (FR) workwear?',
    answer:
      'High-visibility workwear uses bright fabrics and reflective trim so the wearer is easy to see — common around traffic, heavy equipment and road work. Flame-resistant (FR) workwear is made from materials that resist igniting and self-extinguish, for environments with arc flash or flash-fire hazards. Some of our styles combine both. Choose based on your workplace hazard assessment, and check each product page for details.',
    category: 'product',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'womens-fit',
    question: 'Do you carry women’s workwear, not just smaller men’s sizes?',
    answer:
      'Yes. We stock dedicated women’s styles — work pants, tops and uniforms cut for a women’s fit — alongside our men’s line. Each product page lists its own size chart, so order by the measurements for that specific style.',
    category: 'product',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'choose-size',
    question: 'How do I choose the right size?',
    answer:
      'Each product page includes a size chart for that style. Measure your waist, hips, chest and inseam as the chart directs, and compare with the listed measurements rather than ordering your usual size from another brand. If you are between sizes or layer underneath, size up. For sizing questions, contact our support team before ordering — we reply within one business day.',
    category: 'product',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'fabrics',
    question: 'What fabrics do you use?',
    answer:
      'Fabrics vary by style and are listed on each product page. We select materials for durability, comfort and repeated washing — from sturdy cotton work pants to technical fabrics for hi-vis and FR styles. If a specific fabric matters for your work, check the product page or ask us before ordering.',
    category: 'product',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'fr-compliance',
    question: 'Do your FR garments meet specific safety standards?',
    answer:
      'Product pages list the fabric and any rating information we have for that style. Workplace FR requirements vary by job and jurisdiction, so if your employer or safety program requires compliance with a specific standard, verify the details on the product page or contact us before ordering. We would rather answer a question than sell you the wrong garment.',
    category: 'product',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'single-item-order',
    question: 'Can I order a single item, or do you require a minimum order?',
    answer:
      'Individuals can order a single item — there is no minimum for standard catalog orders. Teams and facilities ordering in volume are welcome too; contact us for a bulk quote.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'team-orders',
    question: 'Do you handle team or facility orders?',
    answer:
      'Yes. We regularly outfit work crews, kitchens, clinics and facilities. For volume orders, contact our support team with the styles, sizes and quantities you need, and we will confirm availability and pricing.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'custom-logo',
    question: 'Can I add my company’s logo to Workvigor garments?',
    answer:
      'Branding options may be available for team orders. Contact our support team with the styles and quantities you have in mind, and we will confirm what is possible for your order.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'compare-products',
    question: 'How can I compare styles before ordering?',
    answer:
      'Use our product comparison page to put styles side by side and compare fabrics, features and prices. Each product page also lists full details for that style.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'shipping-time',
    question: 'How long does shipping take?',
    answer:
      'Shipping times and costs depend on your location and the service selected at checkout. See our Shipping & Returns page for details, and contact us if you have a deadline — we will tell you honestly whether we can meet it.',
    category: 'shipping',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'international-shipping',
    question: 'Do you ship outside the United States?',
    answer:
      'Our store is focused on customers in the United States. If you are located elsewhere and interested in Workvigor products, contact our support team and we will see what is possible for your location.',
    category: 'shipping',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'order-status',
    question: 'How do I check my order status?',
    answer:
      'Contact our support team at info@workvigor.com or +1-279-213-1111 with your order number, and we will get back to you within one business day with the current status.',
    category: 'shipping',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'return-policy',
    question: 'What is your return policy?',
    answer:
      'We accept returns of unworn, unwashed items in their original condition within the window stated on our Shipping & Returns page. To start a return, contact our support team with your order number. Custom-branded orders are generally not returnable — we confirm this with you before such an order is produced.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'exchange-size',
    question: 'Can I exchange an item for a different size?',
    answer:
      'Yes. If the fit is not right, contact us within the return window and we will arrange an exchange for the correct size, subject to stock availability. Reviewing the size chart on the product page before ordering helps avoid the round trip.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'washing-instructions',
    question: 'How should I wash my workwear?',
    answer:
      'Always follow the sewn-in care label for that garment — fabrics differ by style. As a general rule: wash similar colors together, close zippers and fasteners before washing, and avoid bleach unless the care label allows it. Following the care label keeps fit, color and trims performing for the life of the garment.',
    category: 'maintenance',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'hi-vis-care',
    question: 'How do I keep high-visibility garments bright?',
    answer:
      'Wash hi-vis garments inside out, follow the care label, and repair or replace them when the fabric fades or reflective trim wears out — a hi-vis garment only works while it is actually bright and reflective. Avoid washing hi-vis items with heavy soil workwear that can abrade the reflective trim.',
    category: 'maintenance',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'fr-care',
    question: 'How do I care for flame-resistant (FR) garments?',
    answer:
      'Follow the sewn-in care label exactly — FR garments can be compromised by the wrong detergent, bleach or fabric softener. Do not use bleach or hydrogen peroxide unless the label permits it, and do not apply starch or fabric softener to FR fabrics. If a garment is damaged or heavily contaminated, retire it; FR protection depends on the fabric staying intact.',
    category: 'maintenance',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'shrinkage',
    question: 'Will my work pants shrink after washing?',
    answer:
      'Shrinkage depends on the fabric and is lowest when you follow the care label. Our fabrics are chosen to hold their shape through repeated washing, but any cotton-rich garment can shrink slightly if washed or dried hot. If you plan to machine dry regularly, consider that when choosing your size.',
    category: 'maintenance',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'warranty',
    question: 'What is the Workvigor warranty?',
    answer:
      'We stand behind the quality of our garments. If an item has a defect in materials or workmanship, contact us and we will make it right — repair, replacement or refund depending on the situation. Normal wear and tear, misuse and damage from improper care are not covered.',
    category: 'warranty',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'warranty-claim',
    question: 'How do I report a problem with an item?',
    answer:
      'Contact our support team at info@workvigor.com or +1-279-213-1111 with your order number, photos of the issue and a short description. We review reports within one business day and tell you the next step — we would rather fix a problem than argue about it.',
    category: 'warranty',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'contact-support',
    question: 'How do I contact Workvigor?',
    answer:
      'Email info@workvigor.com or call +1-279-213-1111. Our office is at 5067 Saddleback St, Montclair, CA 91763, USA. We reply to messages within one business day.',
    category: 'general',
    relatedProducts: [],
    relatedGuides: [],
  },
  {
    id: 'bulk-pricing',
    question: 'Do you offer volume pricing?',
    answer:
      'For team and facility orders we are happy to discuss volume pricing. Contact our support team with the styles, sizes and quantities you need, and we will confirm what we can do.',
    category: 'ordering',
    relatedProducts: [],
    relatedGuides: [],
  },
];
