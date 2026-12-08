const { app, mongoose, start, wrap } = require('../shared/app')(__dirname, 'students');
const text = { type: String, required: true };
const Student = mongoose.model('Student', new mongoose.Schema({ name: text, roll: text, course: text, email: text }));

app.get('/api/students', wrap(async (req, res) => res.json(await Student.find())));
app.post('/api/students', wrap(async (req, res) => res.json(await Student.create(req.body))));
app.put('/api/students/:id', wrap(async (req, res) =>
  res.json(await Student.findByIdAndUpdate(req.params.id, req.body, { runValidators: true }))));
app.delete('/api/students/:id', wrap(async (req, res) =>
  res.json(await Student.findByIdAndDelete(req.params.id))));
start();
