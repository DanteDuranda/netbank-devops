"""A netbank HTTP API-jának minimális kliense. A próbák és a laborvezérlő is ezt használja."""

import json
import time
import urllib.error
import urllib.request
import uuid
from decimal import Decimal

ADMIN = "admin@netbank.test"
DONOR = "judit@demo.netbank.test"
DONOR_HUF, DONOR_EUR = 3344000088880003, 1177000012340004


class Bank:
    def __init__(self, url: str, demo_password: str, admin_password: str) -> None:
        self.url, self.demo_password, self.admin_password = url, demo_password, admin_password

    def request(self, method: str, path: str, body=None, token: str = "", key: str = "", timeout: int = 15):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        if key:
            headers["Idempotency-Key"] = key
        data = None if body is None else json.dumps(body).encode()
        request = urllib.request.Request(self.url + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                status, text = response.status, response.read()
        except urllib.error.HTTPError as error:
            status, text = error.code, error.read()
        try:
            return status, json.loads(text) if text else None
        except ValueError:
            return status, None

    def ok(self, *arguments, **options):
        status, body = self.request(*arguments, **options)
        if status >= 300:
            raise ValueError(f"{arguments[0]} {arguments[1]}: {status} {body}")
        return body

    def login(self, email: str, password: str) -> str:
        return self.ok("POST", "/api/auth/login", {"email": email, "password": password})["accessToken"]

    def version(self) -> dict:
        return self.ok("GET", "/api/version")

    def transfer(self, token: str, source: int, target: int, value: str, key: str = ""):
        body = {"fromAccountId": source, "toAccountId": target, "value": value}
        return self.request("POST", "/api/transactions", body, token, key)

    def customer(self) -> Customer:
        """Végigmegy a valódi úton: regisztráció, jóváhagyás, belépés."""
        name = f"proba{uuid.uuid4().hex[:10]}"
        # A jelszó csak ehhez az eldobható ügyfélhez tartozik.
        email, password = f"{name}@example.test", uuid.uuid4().hex
        person = {
            "username": name,
            "email": email,
            "password": password,
            "surName": "Próba",
            "foreName": "Elek",
        }
        self.ok("POST", "/api/auth/register", person)
        admin = self.login(ADMIN, self.admin_password)
        pending = self.ok("GET", "/api/admin/registrations/pending", token=admin)
        user = next(p for p in pending if p["email"] == email)
        self.ok("POST", f"/api/admin/registrations/{user['id']}/approve", token=admin)
        return Customer(self, email, password)

    def fund(self, customer: Customer, huf: str = "0", eur: str = "0") -> None:
        donor = self.login(DONOR, self.demo_password)
        for source, currency, value in ((DONOR_HUF, "HUF", huf), (DONOR_EUR, "EUR", eur)):
            if Decimal(value):
                status, body = self.transfer(donor, source, customer.open(currency), value, uuid.uuid4().hex)
                if status != 200:
                    raise ValueError(f"feltöltés: {status} {body}")


class Customer:
    def __init__(self, bank: Bank, email: str, password: str) -> None:
        self.bank, self.email, self.password = bank, email, password
        self.accounts: dict[str, int] = {}
        self.token = bank.login(email, password)

    def open(self, currency: str, package: str = "save") -> int:
        if currency not in self.accounts:
            body = {"packageId": package, "accountName": "Próba", "currency": currency}
            account = self.bank.ok("POST", "/api/accounts", body, self.token)
            self.accounts[currency] = int(account["accountNumber"])
        return self.accounts[currency]

    def balance(self, currency: str) -> Decimal:
        accounts = self.bank.ok("GET", "/api/accounts/me", token=self.token)
        number = self.accounts[currency]
        return next(Decimal(str(a["balance"])) for a in accounts if int(a["accountNumber"]) == number)

    def transfer(self, source: str, target: int, value: str, key: str = ""):
        return self.bank.transfer(self.token, self.accounts[source], target, value, key)


def wait(what: str, condition, seconds: int = 60, step: float = 1):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if result := condition():
            return result
        time.sleep(step)
    raise TimeoutError(what)
