
'use strict';

const KEY = 'leaveflow.requests.v1';
const $ = id => document.getElementById(id);

let records = [];

try {
    const saved = JSON.parse(
        localStorage.getItem(KEY) || '[]'
    );

    if (Array.isArray(saved)) {
        records = saved.filter(r =>
            r &&
            typeof r.employee === 'string' &&
            typeof r.type === 'string' &&
            ['Pending', 'Approved', 'Rejected'].includes(r.status)
        );
    }
} catch (error) {
    $('message').textContent = 'Saved records could not be read.';
}

// Save leave requests

function persist() {
    try {
        localStorage.setItem(KEY, JSON.stringify(records));
        return true;
    } catch (error) {
        $('message').textContent =
            'Browser storage unavailable.';
        return false;
    }
}

// Calculate leave duration

function days(start, end) {
    return Math.round(
        (Date.parse(end) - Date.parse(start)) / 86400000
    ) + 1;
}

// Create table cells

function cell(row, value) {
    const td = document.createElement('td');
    td.textContent = value;
    row.append(td);
    return td;
}

function sub(parent, text) {
    const element = document.createElement('span');
    element.className = 'muted';
    element.textContent = text;
    parent.append(element);
}

// Create action buttons

function button(parent, label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', action);
    parent.append(element);
}

// Display dashboard and requests

function render() {
    $('total').textContent = records.length;

    for (const status of ['Pending', 'Approved', 'Rejected']) {
        $(status.toLowerCase()).textContent =
            records.filter(r => r.status === status).length;
    }

    const query = $('search').value.trim().toLowerCase();
    const filter = $('filter').value;

    const visible = records.filter(r =>
        (filter === 'All' || r.status === filter) &&
        [r.employee, r.type, r.reason]
            .join(' ')
            .toLowerCase()
            .includes(query)
    );

    $('rows').replaceChildren();
    $('empty').hidden = visible.length > 0;

    for (const r of visible) {

        const row = document.createElement('tr');

        const employee = cell(row, r.employee);
        sub(employee, r.type);
        sub(employee, r.reason);

        const date = cell(row, r.start);
        sub(date, 'to ' + r.end);

        cell(row, days(r.start, r.end));

        const status = cell(row, '');
        const badge = document.createElement('span');

        badge.className = 'badge ' + r.status;
        badge.textContent = r.status;

        status.append(badge);

        const actions = cell(row, '');

        if (r.status === 'Pending') {

            button(actions, 'Approve', () =>
                update(r, 'Approved')
            );

            button(actions, 'Reject', () =>
                update(r, 'Rejected')
            );

        } else {

            button(actions, 'Reopen', () =>
                update(r, 'Pending')
            );

        }

        button(actions, 'Delete', () => {
            if (confirm('Delete this leave request?')) {

                records = records.filter(
                    item => item.id !== r.id
                );

                persist();
                render();
            }
        });

        $('rows').append(row);
    }
}

// Update approval status

function update(r, status) {

    if (
        status === 'Approved' &&
        records.some(x =>
            x !== r &&
            x.status === 'Approved' &&
            x.employee.toLowerCase() ===
                r.employee.toLowerCase() &&
            x.start <= r.end &&
            x.end >= r.start
        )
    ) {
        alert('This employee already has overlapping approved leave.');
        return;
    }

    r.status = status;

    persist();
    render();
}

// Submit a new leave request

$('leave-form').addEventListener('submit', event => {

    event.preventDefault();

    const form = Object.fromEntries(
        new FormData(event.target)
    );

    form.employee = form.employee.trim();
    form.reason = form.reason.trim();

    if (
        !form.employee ||
        !form.reason ||
        !Number.isFinite(days(form.start, form.end)) ||
        days(form.start, form.end) < 1
    ) {
        $('message').textContent =
            'Please enter valid employee details and dates.';
        return;
    }

    const overlapping = records.some(r =>
        r.employee.toLowerCase() ===
            form.employee.toLowerCase() &&
        r.status !== 'Rejected' &&
        r.start <= form.end &&
        r.end >= form.start
    );

    if (overlapping) {
        $('message').textContent =
            'An overlapping leave request already exists.';
        return;
    }

    records.unshift({
        ...form,
        id: globalThis.crypto?.randomUUID?.() ||
            Date.now() + '-' + Math.random(),
        status: 'Pending'
    });

    if (persist()) {
        $('message').textContent =
            'Leave request submitted successfully!';
    }

    event.target.reset();
    render();
});

// Search and filter

$('search').addEventListener('input', render);
$('filter').addEventListener('change', render);

// Export leave requests to CSV

$('export').addEventListener('click', () => {

    const escape = value => {

        let text = String(value ?? '');

        if (/^[=+\-@\t\r]/.test(text)) {
            text = "'" + text;
        }

        return '"' + text.replace(/"/g, '""') + '"';
    };

    const csv = [
        [
            'Employee',
            'Leave Type',
            'Start Date',
            'End Date',
            'Calendar Days',
            'Reason',
            'Status'
        ],

        ...records.map(r => [
            r.employee,
            r.type,
            r.start,
            r.end,
            days(r.start, r.end),
            r.reason,
            r.status
        ])

    ].map(row =>
        row.map(escape).join(',')
    ).join('\r\n');

    const blob = new Blob([csv], {
        type: 'text/csv;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = 'leave-requests.csv';
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// Initialise application

render();
