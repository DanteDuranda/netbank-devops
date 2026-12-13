import os

import pytest

from bank import Bank


@pytest.fixture(scope="session")
def bank() -> Bank:
    return Bank(os.environ["BASE_URL"], os.environ["DEMO_PASSWORD"], os.environ["ADMIN_PASSWORD"])
