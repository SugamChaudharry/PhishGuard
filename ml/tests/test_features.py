from ml.features import extract_features, FEATURE_NAMES, TRANC0_DOMAINS


def test_feature_order_and_length():
    values = extract_features("https://example.com/login")
    assert len(values) == len(FEATURE_NAMES) == 29


def test_tranco_domain_feature_matches_registered_domain():
    domain = next(iter(TRANC0_DOMAINS))
    assert extract_features(f"https://www.{domain}")[-2] == 1.0
    assert extract_features("https://unranked.example.test")[-2] == 0.0


def test_auth_path_on_ranked_domain_has_context_feature():
    domain = next(iter(TRANC0_DOMAINS))
    assert extract_features(f"https://www.{domain}/account")[-1] == 1.0
    assert extract_features("https://unranked.example.test/account")[-1] == 0.0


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
