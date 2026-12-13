export const en = {
  UNKNOWN_ERROR: 'Error communicating with the server.',
  REGISTER: {
    TITLE: 'Register',
    USERNAME: 'Username',
    FORENAME: 'First name',
    SURNAME: 'Last name',
    PHONE: 'Phone number',
    EMAIL: 'Email',
    PASSWORD: 'Password',
    BUTTON: 'Submit',
    PENDING_INFO:
      'Registration received. An administrator must approve your account before you can sign in.',
    ERROR: {
      EMAIL_TAKEN: 'This email address is already taken.',
      USERNAME_TAKEN: 'This username is already taken.',
      GENERIC: 'Registration failed.',
      PASSWORD_MISMATCH: 'Passwords do not match.',
      PASSWORD_UPPERCASE: 'Password must contain at least one uppercase letter.',
      PASSWORD_LOWERCASE: 'Password must contain at least one lowercase letter.',
      PASSWORD_NUMBER: 'Password must contain at least one number.',
      PASSWORD_LENGTH: 'Password must be at least 8 characters long.'
    }
  },
  LOGIN: {
    TITLE: 'Login',
    EMAIL: 'Email',
    PASSWORD: 'Password',
    BUTTON: 'Login',
    ERROR: {
      NOT_REGISTERED_EMAIL: 'No user found with this email address.',
      WRONG_PASSWORD: 'Incorrect password! Please visit one of our branches to request a new password.',
      PENDING_APPROVAL: 'Your registration is still pending administrator approval.',
      ACCOUNT_SUSPENDED: 'This account has been suspended. Contact support.'
    }
  },
  AUTH: {
    ERROR: {
      PENDING_APPROVAL: 'Your registration is still pending administrator approval.',
      ACCOUNT_SUSPENDED: 'This account has been suspended.'
    }
  },
  NAVBAR: {
    TITLE: 'Dashboard',
    LOGOUT: 'Logout',
    PROFILE: 'My Profile',
    ADMIN: 'Administration'
  },
  USER: {
    ERROR: {
      ACCOUNT_RESTRICTED:
        'Your account is restricted: you cannot open new accounts, transfer money, order cards, use debt requests, or book appointments until an administrator restores full access.'
    },
    RESTRICTED_BANNER: 'Your account is restricted. You can browse information, but banking actions are disabled until an administrator restores full access.'
  },
  PROFILE: {
    TITLE: 'Profile',
    DESCRIPTION: 'View and edit your profile details, profile picture and contact list.',
    PICTURE: 'Profile picture',
    CHANGE_PICTURE: 'Change picture',
    REMOVE_PICTURE: 'Remove picture',
    NAME: 'Name',
    EMAIL: 'Email',
    PHONE: 'Phone number',
    LANGUAGE: 'Language',
    LANGUAGE_HU: 'Hungarian',
    LANGUAGE_EN: 'English',
    SAVE: 'Save profile',
    SAVE_SUCCESS: 'Profile saved successfully.',
    SAVE_ERROR: 'Could not save profile. Please try again.',
    SEARCH_TITLE: 'Search users',
    SEARCH_DESCRIPTION: 'Find other users by email address or phone number and save them as contacts.',
    SEARCH_EMAIL: 'Email',
    SEARCH_PHONE: 'Phone',
    SEARCH: 'Search',
    ADD_CONTACT: 'Add contact',
    CONTACTS_TITLE: 'Saved contacts',
    NO_CONTACTS: 'No saved contacts yet.'
  },
  DASHBOARD_CARD: {
    ACCOUNT_TITLE: 'My Accounts',
    ACCOUNT_DESCRIPTION: 'Manage your accounts and view balances',
    TRANSFER_TITLE: 'Transfer',
    TRANSFER_DESCRIPTION: 'Initiate a transfer',
    DEBT_REQUEST_TITLE: 'Debt Requests',
    DEBT_REQUEST_DESCRIPTION: 'Ask saved contacts to send you money and track responses',
    SAVINGS_TITLE: 'My Savings',
    SAVINGS_DESCRIPTION: 'View your weekly, monthly, yearly transaction statistics in a chart',
    CARDS_TITLE: 'Branch appointments',
    CARDS_DESCRIPTION: 'In-person service at our bank branches'
  },
  DEBT_REQUEST: {
    TITLE: 'Debt Requests',
    DESCRIPTION: 'Create a debt request for saved contacts and manage incoming requests.',
    CONTACT: 'Saved contact',
    CONTACT_PLACEHOLDER: 'Select a saved contact',
    RECEIVE_ACCOUNT: 'Receiver account',
    RECEIVE_ACCOUNT_PLACEHOLDER: 'Select which account receives the money',
    REQUESTER: 'Requester',
    RECIPIENT: 'Recipient',
    AMOUNT: 'Amount',
    CURRENCY: 'Currency',
    DESCRIPTION_LABEL: 'Description',
    DESCRIPTION_PLACEHOLDER: 'What is this request for?',
    SEND: 'Send request',
    SENDING: 'Sending...',
    APPLY: 'Apply',
    DECLINE: 'Decline',
    ACTIONS: 'Actions',
    STATUS: 'Status',
    STATUS_PENDING: 'Pending',
    STATUS_ACCEPTED: 'Accepted',
    STATUS_DECLINED: 'Declined',
    INCOMING_TITLE: 'Incoming requests',
    OUTGOING_TITLE: 'Outgoing requests',
    EMPTY_INCOMING: 'No incoming requests.',
    EMPTY_OUTGOING: 'No outgoing requests.',
    SUCCESS: {
      CREATED: 'Debt request sent.',
      ACCEPTED: 'Debt request accepted and transfer completed.',
      DECLINED: 'Debt request declined.'
    },
    ERROR: {
      INVALID_REQUEST: 'Invalid debt request data.',
      INVALID_CURRENCY: 'Only HUF, EUR, or USD can be requested.',
      NOT_FOUND: 'Debt request not found.',
      NOT_PENDING: 'Debt request is no longer pending.',
      FORBIDDEN: 'You are not allowed to manage this debt request.',
      CONTACT_REQUIRED: 'You can only send debt requests to saved contacts.',
      MISSING_REQUESTER_ACCOUNT: 'No account found for the selected currency.'
    }
  },
  STATISTICS: {
    TITLE: 'Transaction statistics',
    DESCRIPTION: 'Choose which account transactions to display and review them weekly, monthly, or yearly.',
    ACCOUNT: 'Account',
    ACCOUNT_PLACEHOLDER: 'All accounts',
    PERIOD: 'Period',
    WEEKLY: 'Weekly',
    MONTHLY: 'Monthly',
    YEARLY: 'Yearly',
    INCOMING: 'Incoming',
    OUTGOING: 'Outgoing',
    NO_DATA: 'There are no transactions to display with the current filters.',
    LOADING: 'Loading statistics...',
    TOTAL_INCOMING: 'Total incoming',
    TOTAL_OUTGOING: 'Total outgoing',
    NET: 'Net (in − out)',
    NET_TOOLTIP:
      'In the selected period and filters: total incoming minus total outgoing. This is cash-flow net for that slice, not your full account balance.',
    AGGREGATES_TITLE: 'Aggregates',
    DATE: 'Date',
    NET_COLUMN: 'Net',
    AXIS_DATE: 'Date',
    AXIS_AMOUNT: 'Amount'
  },
  ACCOUNTS: {
    ALL_BALANCE: 'Total Balance',
    CREATE: 'Create Account'
  },
  ACCOUNT_CREATE: {
    TITLE: 'Create New Account',
    SUBTITLE: 'Choose account type, then a package and a custom account name.',
    ACCOUNT_TYPE: 'Account type',
    ACCOUNT_TYPE_PLACEHOLDER: 'Select account type',
    ACCOUNT_TYPE_CURRENT: 'Current account',
    ACCOUNT_TYPE_SAVINGS: 'Savings account',
    ACCOUNT_TYPE_SECURITIES: 'Securities account',
    LOADING_PACKAGES: 'Loading packages...',
    CURRENCY: 'Currency',
    CURRENCY_PLACEHOLDER: 'Select a currency',
    MONTHLY_PRICE: 'Monthly fee',
    TRANSACTION_FEE: 'Transaction fee',
    EXCHANGE_FEE: 'Exchange fee',
    ACCOUNT_NAME: 'Account name',
    ACCOUNT_NAME_PLACEHOLDER: 'e.g. Daily Expenses',
    SUBMIT: 'Create account',
    SUBMITTING: 'Creating account...',
    ERROR: {
      SELECT_PACKAGE: 'Please select an account package.',
      INVALID_CURRENCY: 'Please select a valid currency.',
      INVALID_NAME: 'Please enter an account name between 3 and 48 characters.',
      LOAD_PACKAGES: 'Could not load account packages.',
      GENERIC: 'Could not create the account.'
    }
  },
  ACCOUNT_CARD: {
    NUMBER: 'Account Number',
    BALANCE: 'Balance',
    CURRENCY: 'Currency',
    PACKAGE: 'Package',
    MONTHLY_FEE: 'Monthly fee',
    TRANSACTION_FEE: 'Transaction fee',
    EXCHANGE_FEE: 'Exchange fee',
    TYPE_CURRENT: 'Current Account',
    TYPE_SAVINGS: 'Savings Account',
    TYPE_FOREIGN: 'Foreign Currency Account',
    TYPE_SECURITIES: 'Securities Account',
    STATUS_ACTIVE: 'Active',
    STATUS_BLOCKED: 'Blocked',
    STATUS_INACTIVE: 'Inactive',
    OPEN: 'Details',
    CREATE: 'Create Card',
    CREATED_SUCCESS: 'Card created successfully.',
    CARD_NUMBER: 'Card number',
    EXPIRATION_DATE: 'Expiration date',
    SECURITY_CODE: 'Security code',
    OK: 'OK',
    CREATING: 'Creating card...',
    TYPE: 'Type',
    BRAND: 'Brand',
    CREATE_TITLE: 'Request a card',
    NAME: 'Card name',
    NO_CARDS: 'You have no cards for this account yet.',
    NAME_PLACEHOLDER: 'Give your card a name...',
    MAX_CARDS_REACHED: 'You have reached the maximum number of cards for this account.',
    CARDS: 'Cards',
    ERROR: {
      INVALID_REQUEST: 'Please fill in every field.',
      INVALID_BRAND: 'Unknown card brand.',
      INVALID_TYPE: 'Unknown card type.',
      MAX_CARDS_REACHED: 'You have reached the maximum number of cards for this account.'
    }
  },
  ACCOUNT_DETAILS: {
    DELETE: 'Close Account',
    MONEY_FLOW: 'Transaction History',
    TRANSFER: 'Transfer from this account',
    ERROR: {
      NON_ZERO_BALANCE: 'The account balance is not zero, so it cannot be closed.'
    },
    WARNING: {
      NO_TRANCASTIONC_FOUND: 'No transactions found for this account.'
    },
    SUCCESS: {
      DEACTIVATION: 'Your account is now inactive.'
    },
    CREATED_AT: 'Created at'
  },
  TRANSACTION: {
    CREATE_TRANSFER: 'Transfer',
    LOADING_ACCOUNTS: 'Loading your accounts...',
    FROM: 'Transfer from account',
    FROM_ACCOUNT_PLACEHOLDER: 'Select source account',
    TO: 'Recipient account number',
    RECIPIENT_NAME: 'Recipient name',
    RECIPIENT_NAME_PLACEHOLDER: 'Enter recipient name',
    SAVE_CONTACT: 'Save contact',
    AMOUNT: 'Amount',
    TX_FEE: 'Tx Fee',
    CONV_FEE: 'Conv Fee',
    DESCRIPTION: 'Reference (optional)',
    DESCRIPTION_PLACEHOLDER: 'e.g. "Rent", "Utilities", "Gift"...',
    SUBMIT: 'Send Transfer',
    AFTER_SUBMIT: 'Transfer in progress...',
    SAVINGS_OWN_ACCOUNTS_HINT:
      'Transfers from a savings account may only go to your own accounts and have no fees.',
    SAVINGS_DEFAULT_REFERENCE: 'Cash withdrawal',
    TO_ACCOUNT_DROPDOWN_PLACEHOLDER: 'Select destination account',
    WARNING: {
      ACCOUNT_NOT_OWNED: 'This account does not belong to you.',
      ACCOUNT_STATUS: 'The status of the account does not allow this transfer.',
      EXCHANGE_RATE_UNAVAILABLE: 'No up-to-date exchange rate is available. No money was moved, please try again later.',
      IDEMPOTENCY_KEY_REUSED: 'A different transfer was already made with this identifier.',
      ACCOUNT_NOT_FOUND: 'Account number not found.',
      INVALID_ACCOUNT_NUMBER: 'Please enter a valid account number.',
      SAME_ACCOUNT: 'Source and destination accounts must be different.',
      INVALID_AMOUNT: 'Amount must be a positive number.',
      INSUFFICIENT_FUNDS: 'Insufficient funds in the account.',
      ACCOUNT_STATUS_INVALID: 'The account status does not allow transfers.',
      CURRENCY_MISMATCH: 'Source and destination account currencies must match.',
      SAVINGS_TRANSFER_FORBIDDEN:
        'You cannot transfer from a savings account to someone else\'s account. Use one of your other accounts or transfer only between your own accounts.'
    },
    SUCCESS: 'Transfer successful.'
  },
  ADMIN: {
    TITLE: 'Administration',
    DESCRIPTION: 'Approve registrations, manage user access, and review system-wide activity.',
    TAB_PENDING: 'Pending registrations',
    TAB_USERS: 'Users',
    TAB_TRANSACTIONS: 'Transactions',
    TAB_APPOINTMENTS: 'Appointments',
    TAB_PACKAGES: 'Account packages',
    SEARCH_PLACEHOLDER: 'Search by email, username or name',
    SEARCH: 'Search',
    COL_EMAIL: 'Email',
    COL_NAME: 'Name',
    COL_STATUS: 'Status',
    COL_ROLE: 'Role',
    COL_CREATED: 'Registered',
    APPROVE: 'Approve',
    REJECT: 'Reject',
    STATUS_ACTIVE: 'Active',
    STATUS_RESTRICTED: 'Restricted',
    STATUS_SUSPENDED: 'Suspended',
    STATUS_PENDING: 'Pending approval',
    SET_ACTIVE: 'Set active',
    SET_RESTRICTED: 'Restrict',
    SET_SUSPENDED: 'Suspend',
    USER_DETAIL: 'User details',
    ACCOUNTS: 'Accounts',
    RECENT_TX: 'Recent transactions',
    APPTS: 'Appointments (all statuses)',
    NO_PENDING: 'No pending registrations.',
    NO_USERS: 'No users found.',
    NO_TX: 'No transactions.',
    NO_APPTS: 'No booked appointments.',
    NO_USER_APPOINTMENTS: 'This user has no appointments.',
    NO_USER_RECENT_TX: 'No recent transactions for this user.',
    DEBT_REQUESTS_SECTION: 'Payment requests',
    NO_USER_DEBT_REQUESTS: 'No payment requests for this user.',
    COL_DEBT_DIRECTION: 'Direction',
    COL_COUNTERPARTY: 'Other party',
    DEBT_DIRECTION: {
      OUTGOING: 'Outgoing (user requested money)',
      INCOMING: 'Incoming (user was asked to pay)'
    },
    SUCCESS_APPROVED: 'User approved.',
    SUCCESS_REJECTED: 'Registration rejected.',
    SUCCESS_STATUS: 'User status updated.',
    COL_USER: 'User',
    COL_WHEN: 'When',
    COL_TYPE: 'Type',
    COL_BRANCH: 'Branch',
    COL_FROM: 'From',
    COL_TO: 'To',
    COL_AMOUNT: 'Amount',
    COL_DATE: 'Date',
    PAGE: 'Page',
    OF: 'of',
    PREV: 'Previous',
    NEXT: 'Next',
    ACCOUNT_STATUS: {
      PENDING_APPROVAL: 'Pending approval',
      ACTIVE: 'Active',
      RESTRICTED: 'Restricted',
      SUSPENDED: 'Suspended'
    },
    ROLE: {
      USER: 'Customer',
      ADMIN: 'Administrator'
    },
    APPOINTMENT_STATUS: {
      BOOKED: 'Booked',
      CANCELLED: 'Cancelled'
    },
    CONSOLIDATE_HINT:
      "Moves the full positive balance between two of this user's accounts in the same currency (no fee). The backend enforces ownership and account rules.",
    CONSOLIDATE_FROM: 'From account (full balance)',
    CONSOLIDATE_TO: 'To account',
    CONSOLIDATE_RUN: 'Transfer full balance',
    CONSOLIDATE_PICK: 'Choose…',
    CONSOLIDATE_NO_DESTINATION:
      'There is no second account in the same currency for this user. Open another account in that currency or pick a different source account.',
    SUCCESS_CONSOLIDATE: 'Full balance transferred.',
    COL_BANK_STATUS: 'Bank account status',
    COL_ACCOUNT_NUMBER: 'Account no.',
    SAVE_BANK_STATUS: 'Save status',
    SUCCESS_BANK_STATUS: 'Bank account status updated.',
    PACKAGES_HINT:
      'Create packages customers can choose when opening an account. Package ID: letters, digits, underscore or hyphen (max 48). New packages use HUF only.',
    PACKAGES_CURRENCY_HUF: 'Currency: HUF (fixed)',
    COL_PACKAGE_ID: 'Package ID',
    PACKAGE_NAME: 'Display name',
    PACKAGE_CREATE: 'Create package',
    PACKAGE_CREATING: 'Saving…',
    NO_PACKAGES: 'No account packages yet.',
    SUCCESS_PACKAGE_CREATED: 'Account package created.',
    SUCCESS_PACKAGE_ACTIVE: 'Package availability updated.',
    COL_PACKAGE_ACTIVE: 'New accounts',
    PACKAGE_STATUS_ACTIVE: 'Available',
    PACKAGE_STATUS_INACTIVE: 'Deactivated',
    PACKAGE_DEACTIVATE: 'Deactivate',
    PACKAGE_ACTIVATE: 'Activate',
    PACKAGES_VALIDATION: 'Check all fields: valid package ID, name, and non‑negative fees.',
    BANK_STATUS: {
      ACTIVE: 'Active',
      BLOCKED: 'Blocked',
      INACTIVE: 'Inactive'
    },
    ERROR: {
      USER_NOT_FOUND: 'User not found.',
      INVALID_STATUS: 'Invalid user status.',
      CANNOT_MODIFY_ADMIN: 'Cannot modify an administrator account.',
      INVALID_TARGET: 'Invalid target for this action.',
      ACCOUNTS_OWNER_MISMATCH: 'Those accounts do not belong to this user.',
      NOTHING_TO_TRANSFER: 'There is no balance to move from the source account.',
      INVALID_BANK_ACCOUNT_STATUS: 'Invalid bank account status. Use Active, Blocked, or Inactive.',
      ACCOUNT_PACKAGE_INVALID:
        'Invalid package data. Use a unique ID (a–z, 0–9, _ or -), current or savings type only, HUF, and non‑negative amounts.',
      ACCOUNT_PACKAGE_ID_EXISTS: 'A package with this ID already exists.',
      ACCOUNT_PACKAGE_NOT_FOUND: 'Account package not found.'
    }
  },
  APPOINTMENTS: {
    TITLE: 'Branch appointments',
    DESCRIPTION: 'Choose a branch on the map and book a personal appointment.',
    MAP_HINT: 'Fake demo branch',
    BRANCH: 'Bank branch',
    BRANCH_PLACEHOLDER: 'Select a branch',
    DATETIME: 'Date & time',
    HOURLY_HINT: 'Appointments can be booked only on the hour (e.g. 10:00, 11:00).',
    TYPE_LABEL: 'Appointment type',
    TYPE_PLACEHOLDER: 'Select type',
    BOOK: 'Book appointment',
    MY_APPOINTMENTS: 'My appointments',
    EMPTY: 'No appointments yet.',
    CANCEL: 'Cancel',
    SUCCESS: {
      BOOKED: 'Appointment booked.',
      CANCELLED: 'Appointment cancelled.'
    },
    ERROR: {
      INVALID_REQUEST: 'Please choose a branch and an hourly time slot.',
      ALREADY_EXISTS: 'You already have an active appointment. Cancel it first to book a new one.',
      BRANCH_NOT_FOUND: 'Selected branch not found.',
      APPOINTMENT_NOT_FOUND: 'Appointment not found.'
    },
    TYPE: {
      ACCOUNT_OPENING: 'Account opening',
      CASH_WITHDRAWAL: 'Cash withdrawal',
      LOAN_CONSULTATION: 'Loan consultation',
      GENERAL_SUPPORT: 'General support'
    }
  },
  GLOBAL: {
    CANCEL: 'Cancel',
    WARNING: {
      UNKNOWN_ERROR: 'An unknown error occurred.'
    }
  }
};
