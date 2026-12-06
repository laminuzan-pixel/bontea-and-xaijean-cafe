-- Sizes become per Drink: each Drink gets its own copy of every Size it is priced in, so renaming one on a Drink
-- never touches another. Sizes no Drink is priced in are dropped (nothing else points at a Size; Orders keep its name).
DO $$
DECLARE
  r record;
  new_id integer;
BEGIN
  FOR r IN
    SELECT p."drinkId", p."sizeOptionId", o."groupId", o."name", o."soldOut", o."sort"
    FROM "drink_size_price" p JOIN "option" o ON o."id" = p."sizeOptionId"
  LOOP
    INSERT INTO "option" ("groupId", "name", "soldOut", "sort") VALUES (r."groupId", r."name", r."soldOut", r."sort") RETURNING "id" INTO new_id;
    UPDATE "drink_size_price" SET "sizeOptionId" = new_id WHERE "drinkId" = r."drinkId" AND "sizeOptionId" = r."sizeOptionId";
  END LOOP;
  DELETE FROM "option" o USING "option_group" g
  WHERE g."id" = o."groupId" AND g."kind" = 'size'
    AND NOT EXISTS (SELECT 1 FROM "drink_size_price" p WHERE p."sizeOptionId" = o."id");
END $$;
