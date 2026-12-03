import test from 'node:test';
import assert from 'node:assert/strict';
import { DAFTAR_PAKET } from '../src/data/paket.ts';
import {
  MAX_SHIPPING_FEE_IDR,
  generateFaqSchema,
  generateFoodEstablishmentSchema,
  generateProductSchema,
  generateSnackBoxProductSchema,
  getOfferValidityDates,
} from '../src/utils/schema.ts';

test('generateProductSchema includes Merchant Listing offer fields without fake reviews', () => {
  const paket = DAFTAR_PAKET[0];
  const schema = generateProductSchema(paket);
  const { offers } = schema;

  const currentYear = new Date().getFullYear();
  assert.match(offers.validFrom, /^\d{4}-01-01$/);
  assert.match(offers.priceValidUntil, /^\d{4}-12-31$/);
  assert.equal(offers.validFrom, `${currentYear}-01-01`);
  assert.equal(offers.priceValidUntil, `${currentYear + 1}-12-31`);
  assert.ok(offers.priceValidUntil > offers.validFrom);

  assert.equal(offers.shippingDetails['@type'], 'OfferShippingDetails');
  assert.equal(offers.shippingDetails.shippingRate['@type'], 'MonetaryAmount');
  assert.equal(offers.shippingDetails.shippingRate.maxValue, MAX_SHIPPING_FEE_IDR);
  assert.equal(offers.shippingDetails.shippingRate.currency, 'IDR');
  assert.equal('value' in offers.shippingDetails.shippingRate, false);
  assert.equal('minValue' in offers.shippingDetails.shippingRate, false);

  assert.equal(offers.shippingDetails.shippingDestination.addressCountry, 'ID');
  assert.equal('addressRegion' in offers.shippingDetails.shippingDestination, false);

  assert.equal(offers.shippingDetails.deliveryTime.handlingTime.unitCode, 'DAY');
  assert.equal(offers.shippingDetails.deliveryTime.handlingTime.minValue, 1);
  assert.equal(offers.shippingDetails.deliveryTime.handlingTime.maxValue, 3);
  assert.equal(offers.shippingDetails.deliveryTime.transitTime.unitCode, 'DAY');
  assert.equal(offers.shippingDetails.deliveryTime.transitTime.minValue, 0);
  assert.equal(offers.shippingDetails.deliveryTime.transitTime.maxValue, 1);

  assert.equal(offers.hasMerchantReturnPolicy.applicableCountry, 'ID');
  assert.equal(
    offers.hasMerchantReturnPolicy.returnPolicyCategory,
    'https://schema.org/MerchantReturnNotPermitted',
  );

  assert.equal('review' in schema, false);
  assert.equal('aggregateRating' in schema, false);
});

test('generateFoodEstablishmentSchema uses dynamic offer validity dates across menu offers', () => {
  const schema = generateFoodEstablishmentSchema();
  const currentYear = new Date().getFullYear();
  const expectedValidFrom = `${currentYear}-01-01`;
  const expectedValidUntil = `${currentYear + 1}-12-31`;

  const nasiKotakItems = schema.hasMenu.hasMenuSection[0].hasMenuItem;
  assert.ok(nasiKotakItems.length > 0);
  for (const item of nasiKotakItems) {
    if (!('offers' in item) || !item.offers) {
      assert.fail('Expected offers on Nasi Kotak menu item');
    }
    assert.equal(item.offers.validFrom, expectedValidFrom);
    assert.equal(item.offers.priceValidUntil, expectedValidUntil);
  }

  const snackItem = schema.hasMenu.hasMenuSection[1].hasMenuItem[0];
  if (!('offers' in snackItem) || !snackItem.offers) {
    assert.fail('Expected offers on Snack Box menu item');
  }
  assert.equal(snackItem.offers.validFrom, expectedValidFrom);
  assert.equal(snackItem.offers.priceValidUntil, expectedValidUntil);
});

test('getOfferValidityDates rolls validity window forward dynamically by year', () => {
  const validity2027 = getOfferValidityDates(new Date('2027-06-15T00:00:00Z'));
  assert.deepEqual(validity2027, {
    validFrom: '2027-01-01',
    priceValidUntil: '2028-12-31',
  });
});

test('generateFaqSchema emits valid FAQPage JSON-LD from FAQ SSOT', () => {
  const schema = generateFaqSchema();
  assert.equal(schema['@type'], 'FAQPage');
  assert.ok(Array.isArray(schema.mainEntity));
  assert.ok(schema.mainEntity.length >= 4);
  for (const q of schema.mainEntity) {
    assert.equal(q['@type'], 'Question');
    assert.ok(q.name.length > 0);
    assert.equal(q.acceptedAnswer['@type'], 'Answer');
    assert.ok(q.acceptedAnswer.text.length > 0);
  }
});

test('generateSnackBoxProductSchema emits compliant Product offer without fake reviews', () => {
  const schema = generateSnackBoxProductSchema();
  assert.equal(schema['@type'], 'Product');
  assert.equal(schema.offers.url, 'https://dzaniscatering.web.id/rakit-snack-box/');
  assert.equal(schema.offers.seller['@id'], 'https://dzaniscatering.web.id/#organization');
  assert.equal('review' in schema, false);
  assert.equal('aggregateRating' in schema, false);
});

test('generateProductSchema preserves external https image URLs without double-origin prefix', () => {
  const externalPhotoUrl = 'https://dzaniez-back.ethiodeploy.app/uploads/paket-custom.webp';
  const customPkg = {
    ...DAFTAR_PAKET[0],
    foto: externalPhotoUrl,
  };
  const productSchema = generateProductSchema(customPkg);
  assert.deepEqual(productSchema.image, [externalPhotoUrl]);

  const foodSchema = generateFoodEstablishmentSchema(undefined, [customPkg]);
  assert.equal(foodSchema.hasMenu.hasMenuSection[0].hasMenuItem[0].image, externalPhotoUrl);
});
