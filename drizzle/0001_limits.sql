CREATE INDEX rooms_expiry ON rooms(expires);
--> statement-breakpoint
CREATE TABLE permits(day INTEGER, n INTEGER CHECK(n BETWEEN 1 AND 10000), room TEXT, round INTEGER, PRIMARY KEY(day,n), UNIQUE(room,round));
