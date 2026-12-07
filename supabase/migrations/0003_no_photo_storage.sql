-- O app não guarda mais fotos (para não encher o armazenamento):
-- a foto serve só de referência na hora do registro.
drop policy if exists "cc_meal_photos_insert_own" on storage.objects;
