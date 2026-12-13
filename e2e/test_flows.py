"""A dokumentált felhasználói folyamatok a felület nginxén át. Bármelyik környezeten lefuttatható:
minden próba saját ügyfelet hoz létre, így más forgalom nem zavarja."""

import os
import urllib.request
import uuid
from decimal import Decimal

from bank import DONOR_HUF, Bank


def test_expected_version_is_running(bank: Bank):
    expected = os.environ.get("EXPECTED_VERSION")
    assert not expected or bank.version()["version"] == expected


def test_frontend_serves_every_route_with_security_headers(bank: Bank):
    for path in ("/", "/login", "/accounts"):
        with urllib.request.urlopen(bank.url + path, timeout=10) as response:
            assert "<app-root>" in response.read().decode()
            assert "default-src 'self'" in response.headers["Content-Security-Policy"]


def test_flow_1_registration_approval_and_first_account(bank: Bank):
    customer = bank.customer()
    customer.open("HUF")
    bank.fund(customer, huf="250")
    assert customer.balance("HUF") == 250
    history = bank.ok("GET", "/api/transactions/meAll", token=customer.token)
    assert [(t["direction"], t["value"]) for t in history] == [("IN", 250.0)]


def test_flow_2_transfer_with_safe_retry(bank: Bank):
    sender, receiver = bank.customer(), bank.customer()
    bank.fund(sender, huf="100")
    key = uuid.uuid4().hex
    # A "save" csomag megtakarítási számla: innen csak saját számlára lehet utalni.
    assert sender.transfer("HUF", receiver.open("HUF"), "10", key)[1]["code"] == "SAVINGS_TRANSFER_FORBIDDEN"
    body = {"packageId": "plus", "accountName": "Folyószámla", "currency": "HUF"}
    current = int(bank.ok("POST", "/api/accounts", body, sender.token)["accountNumber"])
    assert sender.transfer("HUF", current, "100")[0] == 200

    first = bank.transfer(sender.token, current, receiver.accounts["HUF"], "40", key)
    again = bank.transfer(sender.token, current, receiver.accounts["HUF"], "40", key)

    assert first[0] == again[0] == 200
    assert first[1]["id"] == again[1]["id"], "az ismételt kérés ugyanazt az utalást adja vissza"
    assert first[1]["transactionFee"] == 0.6, "a Plus csomag díja 1,5%"
    assert receiver.balance("HUF") == 40


def test_flow_3_currency_exchange_within_own_accounts(bank: Bank):
    customer = bank.customer()
    huf = customer.open("HUF")
    bank.fund(customer, eur="1")
    status, body = customer.transfer("EUR", huf, "0.5")
    assert status == 200, body
    assert customer.balance("EUR") == Decimal("0.5")
    assert customer.balance("HUF") > 0


def test_rejected_transfers_move_no_money(bank: Bank):
    customer = bank.customer()
    customer.open("HUF")
    bank.fund(customer, huf="5")
    eur = customer.open("EUR")
    assert customer.transfer("HUF", eur, "6")[1]["code"] == "INSUFFICIENT_FUNDS"
    assert bank.transfer(customer.token, DONOR_HUF, customer.accounts["HUF"], "1")[0] == 403
    assert bank.request("GET", f"/api/accounts/detailed/{DONOR_HUF}", token=customer.token)[0] == 403
    assert bank.request("GET", "/api/admin/users", token=customer.token)[0] == 403
    assert customer.balance("HUF") == 5


def test_metrics_are_not_public(bank: Bank):
    for path in ("/actuator/prometheus", "/api/../actuator/prometheus"):
        with urllib.request.urlopen(bank.url + path, timeout=10) as response:
            assert "netbank_" not in response.read().decode()
