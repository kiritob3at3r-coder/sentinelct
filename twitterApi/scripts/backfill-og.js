const path = require('path');
const apiDir = path.join(__dirname, '..', 'api');
const mongoose = require(path.join(apiDir, 'node_modules', 'mongoose'));
const config = require(path.join(apiDir, 'src', 'config'));
const Article = require(path.join(apiDir, 'src', 'db', 'models', 'Article'));

function extractFirstImage(html) {
  if (!html) return '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : '';
}

(async () => {
  await mongoose.connect(config.MONGODB_URI);
  const articles = await Article.find({ $or: [{ ogImage: '' }, { ogImage: null }, { ogImage: { $exists: false } }] }).lean();
  let updated = 0;
  for (const a of articles) {
    const img = a.coverImage || extractFirstImage(a.content);
    if (img) {
      await Article.updateOne({ _id: a._id }, { $set: { ogImage: img } });
      updated++;
      console.log('Updated:', a.slug, '->', img.substring(0, 80));
    }
  }
  console.log('Backfilled ' + updated + '/' + articles.length + ' articles');
  await mongoose.disconnect();
})();
