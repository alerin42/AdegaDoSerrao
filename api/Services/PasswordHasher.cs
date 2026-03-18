using Isopoh.Cryptography.Argon2;

namespace AdegaSerrao.Api.Services;

public interface IPasswordHasher
{
    string Hash(string password);
    bool   Verify(string password, string hash);
}

public sealed class Argon2IdHasher : IPasswordHasher
{
    public string Hash(string password)
    {
        var config = new Argon2Config
        {
            Type        = Argon2Type.DataIndependentAddressing,
            Version     = Argon2Version.Nineteen,
            MemoryCost  = 65536,
            TimeCost    = 3,
            Lanes       = 1,
            Threads     = 1,
            Password    = System.Text.Encoding.UTF8.GetBytes(password),
            HashLength  = 32
        };
        using var argon2 = new Argon2(config);
        using var hash   = argon2.Hash();
        return config.EncodeString(hash.Buffer);
    }

    public bool Verify(string password, string hash)
    {
        return Argon2.Verify(hash, password);
    }
}
