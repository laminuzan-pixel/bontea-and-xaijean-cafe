CREATE TABLE "category_option_group" (
	"categoryId" integer NOT NULL,
	"groupId" integer NOT NULL,
	CONSTRAINT "category_option_group_categoryId_groupId_pk" PRIMARY KEY("categoryId","groupId")
);
--> statement-breakpoint
ALTER TABLE "category" ADD COLUMN "defaultSizes" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "category_option_group" ADD CONSTRAINT "category_option_group_categoryId_category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_option_group" ADD CONSTRAINT "category_option_group_groupId_option_group_id_fk" FOREIGN KEY ("groupId") REFERENCES "public"."option_group"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Start each Category's defaults from its Menu items as they are: the Option groups every non-archived one has on
-- (size groups aside), and the Size names of its first priced one.
INSERT INTO "category_option_group" ("categoryId", "groupId")
SELECT d."categoryId", dg."groupId"
FROM "drink" d
JOIN "drink_option_group" dg ON dg."drinkId" = d."id"
JOIN "option_group" g ON g."id" = dg."groupId"
WHERE NOT d."archived" AND g."kind" <> 'size'
GROUP BY d."categoryId", dg."groupId"
HAVING count(*) = (SELECT count(*) FROM "drink" d2 WHERE d2."categoryId" = d."categoryId" AND NOT d2."archived");--> statement-breakpoint
UPDATE "category" c SET "defaultSizes" = f."names"
FROM (
  SELECT DISTINCT ON (d."categoryId") d."categoryId",
    (SELECT array_agg(o."name" ORDER BY o."sort", o."id") FROM "drink_size_price" p JOIN "option" o ON o."id" = p."sizeOptionId" WHERE p."drinkId" = d."id") AS "names"
  FROM "drink" d
  WHERE NOT d."archived" AND EXISTS (SELECT 1 FROM "drink_size_price" p WHERE p."drinkId" = d."id")
  ORDER BY d."categoryId", d."id"
) f
WHERE c."id" = f."categoryId";
