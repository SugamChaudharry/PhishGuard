from ml.features import extract_features, FEATURE_NAMES, parse_url, registered_domain


def test_feature_order_and_length():
    values = extract_features("https://example.com/login")
    assert len(values) == len(FEATURE_NAMES) == 27


def test_registered_domain_uses_public_suffix_rules():
    assert registered_domain("www.gla.ac.in") == "gla.ac.in"
    assert registered_domain("www.example.co.uk") == "example.co.uk"
    assert extract_features("https://www.gla.ac.in/")[5] == 1.0


def test_ip_and_http():
    values = extract_features("http://192.168.0.1/login/verify")
    assert values[4] == 3.0
    assert values[10] == 0.0
    assert values[11] == 0.0
    assert values[12] >= 2.0


def test_missing_scheme():
    values = extract_features("example.com/account")
    assert values[1] == 11.0
    assert values[10] == 0.0


def test_port_and_at():
    _, _, authority, host, path, _ = parse_url("https://user@example.com:8443/login")
    assert "@" in authority
    assert ":8443" in authority
    assert authority == "user@example.com:8443"
    assert host == "example.com"
    assert path == "/login"
