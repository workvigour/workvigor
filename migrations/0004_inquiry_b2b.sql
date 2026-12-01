-- B2B qualification fields from the request-a-quote / contact form: order volume,
-- customization needs, product categories of interest and the consent confirmation
-- were collected by the form but dropped by the contact worker before persisting.
ALTER TABLE `inquiry` ADD COLUMN `order_volume` text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE `inquiry` ADD COLUMN `customization` text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE `inquiry` ADD COLUMN `product_interest` text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE `inquiry` ADD COLUMN `consent` text NOT NULL DEFAULT '';
