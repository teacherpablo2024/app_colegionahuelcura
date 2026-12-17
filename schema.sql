PRAGMA foreign_keys=ON;
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS teacher (id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS students (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, course TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)), card TEXT UNIQUE, access TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS items (
 id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN('award','reward')),
 name TEXT NOT NULL, cost INTEGER NOT NULL CHECK(cost BETWEEN 1 AND 100000),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS movements (
 id INTEGER PRIMARY KEY, request TEXT UNIQUE NOT NULL, student INTEGER NOT NULL REFERENCES students,
 item INTEGER REFERENCES items, kind TEXT NOT NULL CHECK(kind IN('award','reward','fix')),
 reason TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount<>0),
 actor TEXT NOT NULL DEFAULT 'Docente', date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS history ON movements(student,id);
CREATE TRIGGER IF NOT EXISTS positive_balance BEFORE INSERT ON movements
 WHEN NEW.amount + COALESCE((SELECT SUM(amount) FROM movements WHERE student=NEW.student),0)<0
 BEGIN SELECT RAISE(ABORT,'negative'); END;
CREATE TRIGGER IF NOT EXISTS immutable BEFORE UPDATE ON movements BEGIN SELECT RAISE(ABORT,'immutable'); END;
CREATE TRIGGER IF NOT EXISTS permanent BEFORE DELETE ON movements BEGIN SELECT RAISE(ABORT,'immutable'); END;
INSERT OR IGNORE INTO items(id,kind,name,cost) VALUES
 (1,'award','Participación',5),(2,'award','Trabajo en equipo',10),(3,'award','Desafío STEM',15),
 (4,'reward','Elegir la música de la clase',20),(5,'reward','Liderar un experimento',40);
PRAGMA user_version=1;
COMMIT;
