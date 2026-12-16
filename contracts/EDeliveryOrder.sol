// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title EDeliveryOrder
 * @notice Smart contract E-Delivery Order untuk memastikan satu izin pengambilan
 *         barang hanya dapat digunakan tepat satu kali oleh operator gudang yang ditunjuk.
 * @dev Alur status: BelumTerbit (0) -> Aktif (1) -> Digunakan (2).
 *      Seluruh pemeriksaan izin dan transisi status ditegakkan langsung di kontrak.
 *      Catatan penggunaan on-chain hanya menandai pemakaian izin digital,
 *      bukan bukti bahwa barang fisik benar-benar telah diambil.
 */
contract EDeliveryOrder {
    enum StatusIzin {
        BelumTerbit,
        Aktif,
        Digunakan
    }

    struct IzinPengambilan {
        string idIzin;
        string referensiBarang;
        address penerbit;
        address operatorGudang;
        StatusIzin status;
        uint256 waktuTerbit;
        uint256 waktuDigunakan;
    }

    /// @notice Alamat penerbit utama (deployer kontrak)
    address public immutable penerbitUtama;

    /// @dev Pemetaan keccak256(idIzin) => data izin pengambilan
    mapping(bytes32 => IzinPengambilan) private _daftarIzin;

    /// @dev Daftar kunci seluruh izin untuk memudahkan pembacaan di UI demo
    bytes32[] private _semuaKunciIzin;

    // -------------------------------------------------------------------------
    // Custom Errors (alasan penolakan eksplisit & hemat gas)
    // -------------------------------------------------------------------------
    error BukanPenerbit(address pemanggil, address penerbitSah);
    error BukanOperatorSah(address pemanggil, address operatorSah);
    error IdIzinKosong();
    error ReferensiBarangKosong();
    error AlamatOperatorTidakValid();
    error OperatorSamaDenganPenerbit();
    error IdIzinSudahTerdaftar(string idIzin);
    error IzinBelumTerbit(string idIzin);
    error IzinSudahDigunakan(string idIzin);

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------
    event IzinDiterbitkan(
        bytes32 indexed kunciIzin,
        string idIzin,
        string referensiBarang,
        address indexed penerbit,
        address indexed operatorGudang,
        uint256 waktuTerbit
    );

    event IzinDigunakan(
        bytes32 indexed kunciIzin,
        string idIzin,
        address indexed operatorGudang,
        uint256 waktuDigunakan
    );

    // -------------------------------------------------------------------------
    // Modifier
    // -------------------------------------------------------------------------
    modifier hanyaPenerbit() {
        if (msg.sender != penerbitUtama) {
            revert BukanPenerbit(msg.sender, penerbitUtama);
        }
        _;
    }

    constructor() {
        penerbitUtama = msg.sender;
    }

    /**
     * @notice Menerbitkan izin pengambilan baru (BelumTerbit -> Aktif).
     * @param idIzin Identifier unik izin pengambilan (tidak boleh kosong / duplikat).
     * @param referensiBarang Referensi singkat barang sintetis (tidak boleh kosong).
     * @param operatorGudang Alamat operator gudang yang ditunjuk (tidak boleh 0x0 atau sama dengan penerbit).
     */
    function terbitkanIzin(
        string calldata idIzin,
        string calldata referensiBarang,
        address operatorGudang
    ) external hanyaPenerbit {
        if (bytes(idIzin).length == 0) {
            revert IdIzinKosong();
        }
        if (bytes(referensiBarang).length == 0) {
            revert ReferensiBarangKosong();
        }
        if (operatorGudang == address(0)) {
            revert AlamatOperatorTidakValid();
        }
        // Mitigasi risiko separation of duties: penerbit tidak boleh menunjuk dirinya sendiri
        if (operatorGudang == penerbitUtama) {
            revert OperatorSamaDenganPenerbit();
        }

        bytes32 kunciIzin = _hitungKunci(idIzin);
        if (_daftarIzin[kunciIzin].status != StatusIzin.BelumTerbit) {
            revert IdIzinSudahTerdaftar(idIzin);
        }

        uint256 sekarang = block.timestamp;
        _daftarIzin[kunciIzin] = IzinPengambilan({
            idIzin: idIzin,
            referensiBarang: referensiBarang,
            penerbit: msg.sender,
            operatorGudang: operatorGudang,
            status: StatusIzin.Aktif,
            waktuTerbit: sekarang,
            waktuDigunakan: 0
        });
        _semuaKunciIzin.push(kunciIzin);

        emit IzinDiterbitkan(
            kunciIzin,
            idIzin,
            referensiBarang,
            msg.sender,
            operatorGudang,
            sekarang
        );
    }

    /**
     * @notice Menandai izin aktif sebagai sudah digunakan (Aktif -> Digunakan).
     * @dev Hanya dapat dipanggil oleh operator gudang yang ditunjuk saat status Aktif.
     * @param idIzin Identifier unik izin yang akan dipakai.
     */
    function gunakanIzin(string calldata idIzin) external {
        bytes32 kunciIzin = _hitungKunci(idIzin);
        IzinPengambilan storage izin = _daftarIzin[kunciIzin];

        if (izin.status == StatusIzin.BelumTerbit) {
            revert IzinBelumTerbit(idIzin);
        }
        if (msg.sender != izin.operatorGudang) {
            revert BukanOperatorSah(msg.sender, izin.operatorGudang);
        }
        if (izin.status == StatusIzin.Digunakan) {
            revert IzinSudahDigunakan(idIzin);
        }

        izin.status = StatusIzin.Digunakan;
        izin.waktuDigunakan = block.timestamp;

        emit IzinDigunakan(kunciIzin, idIzin, msg.sender, izin.waktuDigunakan);
    }

    /**
     * @notice Membaca detail lengkap sebuah izin berdasarkan ID.
     */
    function cekIzin(string calldata idIzin) external view returns (IzinPengambilan memory) {
        return _daftarIzin[_hitungKunci(idIzin)];
    }

    /**
     * @notice Membaca status izin saja (0 = BelumTerbit, 1 = Aktif, 2 = Digunakan).
     */
    function cekStatus(string calldata idIzin) external view returns (StatusIzin) {
        return _daftarIzin[_hitungKunci(idIzin)].status;
    }

    /**
     * @notice Jumlah total izin yang pernah diterbitkan.
     */
    function totalIzin() external view returns (uint256) {
        return _semuaKunciIzin.length;
    }

    /**
     * @notice Mengambil daftar seluruh izin untuk kebutuhan UI demo.
     */
    function ambilSemuaIzin() external view returns (IzinPengambilan[] memory) {
        uint256 jumlah = _semuaKunciIzin.length;
        IzinPengambilan[] memory hasil = new IzinPengambilan[](jumlah);
        for (uint256 i = 0; i < jumlah; i++) {
            hasil[i] = _daftarIzin[_semuaKunciIzin[i]];
        }
        return hasil;
    }

    function _hitungKunci(string calldata idIzin) private pure returns (bytes32) {
        return keccak256(abi.encodePacked(idIzin));
    }
}
