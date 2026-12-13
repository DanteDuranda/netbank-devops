-- Az árfolyamot háttérfolyamat írja, az utalás innen olvassa: pénzmozgás közben nincs külső hívás.
CREATE TABLE exchange_rates (
    base varchar(3) NOT NULL,
    target varchar(3) NOT NULL,
    rate numeric(24,12) NOT NULL CHECK (rate > 0),
    fetched_at timestamptz NOT NULL,
    PRIMARY KEY (base, target)
);
