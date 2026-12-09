const { app, mongoose, start, finish, wrap } = require('./shared/app')(__dirname, 'students');
const text = { type: String, required: true };
const Student = mongoose.models.Student || mongoose.model('Student', new mongoose.Schema({
  name: text, roll: text, course: text, email: text
}));

app.get('/api/students', wrap(async (req, res) => res.json(await Student.find())));
app.post('/api/students', wrap(async (req, res) => res.json(await Student.create(req.body))));
app.put('/api/students/:id', wrap(async (req, res) => {
  const updated = await Student.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!updated) return res.status(404).json({ error: 'Student not found' });
  res.json(updated);
}));
app.delete('/api/students/:id', wrap(async (req, res) => {
  const deleted = await Student.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Student not found' });
  res.json(deleted);
}));

if (require.main === module && !process.env.VERCEL) {
  start().catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  finish();
}

module.exports = app;
