from ml.features import extract_features, FEATURE_NAMES


def test_feature_order_and_length():
    values = extract_features("https://example.com/login")
    assert len(values) == len(FEATURE_NAMES) == 27


def test_ip_and_http():
    values = extract_features("http://192.168.0.1/login/verify")
    assert values[4] == 1.0
    assert values[13] == 0.0
    assert values[14] == 0.0
    assert values[15] >= 2.0


def test_missing_scheme():
    values = extract_features("example.com/account")
    assert values[1] == 11.0
    assert values[13] == 0.0


def test_port_and_at():
    values = extract_features("https://user@example.com:8443/login")
    assert values[8] == 1.0
    assert values[9] == 1.0
